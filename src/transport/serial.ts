import { SerialPort } from 'serialport';
import type { Transport } from './types.js';

/** Construction/import does not open a port. No retries, scanning or device writes. */
export class SerialTransport implements Transport {
  private readonly port: SerialPort;
  constructor(path: string, baudRate: number) {
    this.port = new SerialPort({ path, baudRate, dataBits: 8, stopBits: 1, parity: 'none', autoOpen: false, lock: true });
  }
  open(): Promise<void> {
    return new Promise((resolve, reject) => this.port.open(error => error ? reject(error) : resolve()));
  }
  close(): Promise<void> {
    if (!this.port.isOpen) return Promise.resolve();
    return new Promise((resolve, reject) => this.port.close(error => error ? reject(error) : resolve()));
  }
  write(bytes: Buffer): Promise<void> {
    return new Promise((resolve, reject) => this.port.write(bytes, error => {
      if (error) reject(error);
      else this.port.drain(error => error ? reject(error) : resolve());
    }));
  }
  onData(listener: (bytes: Buffer) => void): () => void {
    this.port.on('data', listener);
    return () => { this.port.off('data', listener); };
  }
  onError(listener: (error: Error) => void): () => void {
    const closed = () => listener(new Error('serial port disconnected'));
    this.port.on('error', listener); this.port.on('close', closed);
    return () => { this.port.off('error', listener); this.port.off('close', closed); };
  }
}
