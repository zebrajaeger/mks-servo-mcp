export async function boundedClose(close: () => Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([close(), new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Port close deadline exceeded (2000 ms)')), 2000);
    })]);
  } finally { clearTimeout(timer); }
}
