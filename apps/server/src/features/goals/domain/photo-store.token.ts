import { InjectionToken } from "#di";
import type { PhotoStore } from "#features/goals/domain/photo-store";

export const photoStoreToken = new InjectionToken<PhotoStore>("PhotoStore");
