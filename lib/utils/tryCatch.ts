type AsyncReturn<R> = [R, null] | [null, Error];

/** Logs the failure, because callers only show the user a short message. */
export default async function tryCatch<R>(promise: Promise<R>): Promise<AsyncReturn<R>> {
  try {
    return [await promise, null];
  } catch (error) {
    console.error(error);
    return [null, error instanceof Error ? error : new Error(String(error))];
  }
}
