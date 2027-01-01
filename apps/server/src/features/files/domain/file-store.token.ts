import { InjectionToken } from "#di";
import type { FileStore } from "#features/files/domain/file-store";

export const fileStoreToken = new InjectionToken<FileStore>("FileStore");
