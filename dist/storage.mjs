import { translate as t } from './i18n.mjs?v=bilingual-1';
const storeName = 'workspace';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('zhitu-mind-editor', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error(t('数据库正在其他页面中使用。')));
  });
}

let database;
function getDatabase() {
  database ??= openDatabase().catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

export async function loadWorkspace() {
  const db = await getDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const store = transaction.objectStore(storeName);
    const document = store.get('document');
    const archive = store.get('archive');
    const file = store.get('file');
    transaction.oncomplete = () => resolve({ document: document.result, archive: archive.result, file: file.result });
    transaction.onabort = () => reject(transaction.error);
  });
}

export async function saveWorkspace(document, { archive, file }) {
  const db = await getDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    store.put(document, 'document');
    if (archive === null) store.delete('archive');
    else if (archive !== undefined) store.put(archive, 'archive');
    if (file === null) store.delete('file');
    else if (file !== undefined) store.put(file, 'file');
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}
