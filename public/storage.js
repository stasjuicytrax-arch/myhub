import {validate} from './domain.js';

const DB_NAME = 'my-hub';
const STORE = 'documents';
const KEY = 'state';
let connection;

function open() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      let blocked = false;
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onblocked = () => {
        blocked = true;
        reject(new Error('Закройте My Hub в других вкладках и попробуйте снова.'));
      };
      request.onerror = () => reject(new Error('Не удалось открыть хранилище браузера.'));
      request.onsuccess = () => {
        const db = request.result;
        if (blocked) {
          db.close();
          return;
        }
        db.onversionchange = () => {
          db.close();
          connection = undefined;
        };
        db.onclose = () => { connection = undefined; };
        resolve(db);
      };
    }).catch(error => {
      connection = undefined;
      throw error;
    });
  }
  return connection;
}

export async function read() {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readonly');
    const request = transaction.objectStore(STORE).get(KEY);
    transaction.onabort = () => reject(new Error('Не удалось прочитать записи.'));
    transaction.oncomplete = () => {
      try {
        resolve(request.result === undefined ? null : validate(request.result));
      } catch (error) {
        reject(error);
      }
    };
  });
}

export async function write(state, expected) {
  const snapshot = validate(structuredClone(state));
  const expectedValue = JSON.stringify(expected);
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    const store = transaction.objectStore(STORE);
    const request = store.get(KEY);
    let error = new Error('Не удалось сохранить записи. Попробуйте ещё раз.');
    request.onsuccess = () => {
      try {
        if (JSON.stringify(request.result === undefined ? null : request.result) !== expectedValue) {
          error = new Error('Данные изменились в другой вкладке. Откройте свежие записи и повторите действие.');
          error.code = 'CONFLICT';
          transaction.abort();
          return;
        }
        store.put(snapshot, KEY);
      } catch {
        transaction.abort();
      }
    };
    transaction.onabort = () => reject(error);
    transaction.oncomplete = () => resolve(true);
  });
}
