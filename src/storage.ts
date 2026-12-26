import { shopKey, shopPolicy, type Bill, type ShopPolicy } from './bills';

const store = 'bills';
const policies = 'policies';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('billreminder', 2);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(store)) database.createObjectStore(store, { keyPath: 'id' });
      database.createObjectStore(policies);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveBill(bill: Bill, remember: boolean): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction([store, policies], 'readwrite');
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new Error('Save was interrupted.'));
      const policy = remember && shopPolicy(bill.returnPolicy);
      const key = shopKey(bill.shop);
      if (policy && key) transaction.objectStore(policies).put(policy, key);
      transaction.objectStore(store).put(bill);
    });
  } finally {
    database.close();
  }
}

export async function listPolicies(): Promise<Map<string, ShopPolicy>> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(policies);
      const request = transaction.objectStore(policies).openCursor();
      const results = new Map<string, ShopPolicy>();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        results.set(String(cursor.key), cursor.value);
        cursor.continue();
      };
      transaction.oncomplete = () => resolve(results);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export async function recordExport(id: string, kind: 'return' | 'warranty', date: string): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(store, 'readwrite');
      const bills = transaction.objectStore(store);
      const request = bills.get(id);
      request.onsuccess = () => {
        const bill: Bill | undefined = request.result;
        if (!bill) {
          transaction.abort();
          return;
        }
        bill.exportedDates = { ...bill.exportedDates, [kind]: date };
        bills.put(bill);
      };
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export async function listBills(): Promise<Bill[]> {
  const database = await openDatabase();
  try {
    return await new Promise<Bill[]>((resolve, reject) => {
      const request = database.transaction(store).objectStore(store).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}
