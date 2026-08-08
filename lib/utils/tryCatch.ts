type Maybe<T> = T | null;

type AsyncResult = any;
type AsyncError = any;
type AsyncReturn <R, E> = [Maybe<R>, Maybe<E>];
type AsyncFn = Promise<AsyncResult>;

export default async function tryCatch <R = AsyncResult, E = AsyncError>(
  fn: AsyncFn
): Promise<AsyncReturn<R, E>> {
  try {
    const data: R = await fn;
    return [data, null];
  } catch (error) {
    // should fix this any soon
    return [null, error as any]
  }
}
