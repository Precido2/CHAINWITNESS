import { Buffer } from 'buffer';

// Solana web3.js reads Buffer as a global in the browser.
if (!(globalThis as { Buffer?: unknown }).Buffer) {
  (globalThis as { Buffer?: unknown }).Buffer = Buffer;
}
