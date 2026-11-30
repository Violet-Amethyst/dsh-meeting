/** Mono 16 kHz signed 16-bit PCM: 32 bytes per millisecond. */
export const BYTES_PER_MS = 32
/** Size of the canonical PCM WAV header written before the samples. */
export const WAV_HEADER_BYTES = 44
const SAMPLE_RATE = 16_000

/**
 * Canonical 44-byte header of a mono 16 kHz 16-bit PCM WAV. RIFF sizes are 32-bit, so one file holds at most about 37 hours.
 * @param dataBytes - sample bytes that follow the header.
 * @returns the header bytes.
 */
export function wavHeader(dataBytes: number): Buffer<ArrayBuffer> {
  const header = Buffer.alloc(WAV_HEADER_BYTES)
  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(36 + dataBytes, 4)
  header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii')
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(SAMPLE_RATE, 24)
  header.writeUInt32LE(SAMPLE_RATE * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36, 'ascii')
  header.writeUInt32LE(dataBytes, 40)
  return header
}
