type AsyncReturn <R, E> = [R, null] | [null, E];

export default async function tryCatch <R, E = Error>(
  fn: Promise<R>
): Promise<AsyncReturn<R, E>> {
  try {
    const data: R = await fn;
    return [data, null];
  } catch (error) {
    return [null, error as E]
  }
}
