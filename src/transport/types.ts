export interface Transport {
  open(): Promise<void>;
  close(): Promise<void>;
  write(bytes: Buffer): Promise<void>;
  onData(listener: (bytes: Buffer) => void): () => void;
  onError(listener: (error: Error) => void): () => void;
}
