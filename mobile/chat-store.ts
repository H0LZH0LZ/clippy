import type { ChatRecord, ChatWithMessages } from "../src/types/interfaces";

const DATABASE = "clippy";
const STORE = "chats";

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * The chats, kept in the database of the web view. Without it they are only
 * kept until the app is closed.
 */
export class ChatStore {
  private database: IDBDatabase | undefined;
  private chats = new Map<string, ChatWithMessages>();

  public async open() {
    const request = indexedDB.open(DATABASE, 1);

    request.onupgradeneeded = () =>
      request.result.createObjectStore(STORE, { keyPath: "chat.id" });
    this.database = await done(request);

    const stored: ChatWithMessages[] = await done(
      this.database.transaction(STORE).objectStore(STORE).getAll(),
    );

    for (const chat of stored) {
      this.chats.set(chat.chat.id, chat);
    }
  }

  private async write(change: (store: IDBObjectStore) => IDBRequest) {
    if (this.database) {
      await done(
        change(
          this.database.transaction(STORE, "readwrite").objectStore(STORE),
        ),
      ).catch((error) => console.warn("Could not store the chats", error));
    }
  }

  public async getRecords(): Promise<Record<string, ChatRecord>> {
    return Object.fromEntries(
      [...this.chats].map(([id, { chat }]) => [id, chat]),
    );
  }

  public async get(id: string): Promise<ChatWithMessages | null> {
    return this.chats.get(id) || null;
  }

  public async put(chat: ChatWithMessages) {
    this.chats.set(chat.chat.id, chat);
    await this.write((store) => store.put(chat));
  }

  public async delete(id: string) {
    this.chats.delete(id);
    await this.write((store) => store.delete(id));
  }

  public async clear() {
    this.chats.clear();
    await this.write((store) => store.clear());
  }
}
