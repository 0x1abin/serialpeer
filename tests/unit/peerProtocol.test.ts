import { describe, expect, it } from 'vitest'
import {
  PEER_PROTOCOL_VERSION,
  SerialReplayBuffer,
  isPeerMessage,
  validatePeerMessage,
} from '~/utils/peerProtocol'

describe('peer protocol runtime validation', () => {
  it('exposes a positive integer protocol version', () => {
    expect(Number.isInteger(PEER_PROTOCOL_VERSION)).toBe(true)
    expect(PEER_PROTOCOL_VERSION).toBeGreaterThan(0)
  })

  it.each([
    null,
    undefined,
    'serial:data',
    1,
    [],
    {},
    { version: PEER_PROTOCOL_VERSION },
    { version: PEER_PROTOCOL_VERSION, type: 'unknown:event' },
  ])('rejects a malformed envelope: %j', (input) => {
    expect(validatePeerMessage(input)).toBeNull()
    expect(isPeerMessage(input)).toBe(false)
  })

  it('rejects oversized writes before encoding and requires bytes for RAW writes', () => {
    expect(validatePeerMessage({
      version: PEER_PROTOCOL_VERSION,
      type: 'serial:write',
      requestId: 'too-large',
      data: 'x'.repeat(64 * 1024 + 1),
      format: 'ASCII',
    })).toBeNull()
    expect(validatePeerMessage({
      version: PEER_PROTOCOL_VERSION,
      type: 'serial:write',
      requestId: 'raw-string',
      data: 'not-bytes',
      format: 'RAW',
    })).toBeNull()
  })
})

describe('SerialReplayBuffer', () => {
  it('assigns increasing sequence numbers and filters snapshots by sequence', () => {
    const buffer = new SerialReplayBuffer(1024, 10)
    const first = buffer.append('first')
    const second = buffer.append('second')
    const third = buffer.append('third')

    expect(second.seq).toBe(first.seq + 1)
    expect(third.seq).toBe(second.seq + 1)
    expect(buffer.snapshot()).toEqual([first, second, third])
    expect(buffer.snapshot(first.seq)).toEqual([second, third])
    expect(buffer.snapshot(third.seq)).toEqual([])
  })

  it('evicts the oldest chunks when the count limit is exceeded', () => {
    const buffer = new SerialReplayBuffer(1024, 2)
    buffer.append('first')
    const second = buffer.append('second')
    const third = buffer.append('third')

    expect(buffer.snapshot()).toEqual([second, third])
  })

  it('measures the byte limit as UTF-8 rather than JavaScript code units', () => {
    const buffer = new SerialReplayBuffer(4, 10)
    buffer.append('éé') // four UTF-8 bytes, two JavaScript code units
    const newest = buffer.append('x')

    expect(buffer.snapshot()).toEqual([newest])
  })
})
