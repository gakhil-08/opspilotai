import assert from 'node:assert/strict';
import test from 'node:test';
import {
  downsampleFloat32To16kHz,
  encodeMicFloat32ToBase64Pcm16,
  float32ToPcm16Bytes,
  pcm16Base64ToFloat32,
  uint8ArrayToBase64,
} from './pcmCodec';

test('downsamples 48kHz audio cleanly to 16kHz length ratio', () => {
  const input = new Float32Array(4800);
  input.fill(0.5);
  const resampled = downsampleFloat32To16kHz(input, 48000);
  assert.equal(resampled.length, 1600);
  assert.ok(Math.abs(resampled[0] - 0.5) < 0.001);
});

test('round-trips Float32 samples through little-endian PCM16 base64 cleanly', () => {
  const samples = new Float32Array([-1.0, -0.5, 0, 0.5, 0.99]);
  const bytes = float32ToPcm16Bytes(samples);
  assert.equal(bytes.byteLength, 10);

  const b64 = uint8ArrayToBase64(bytes);
  const decoded = pcm16Base64ToFloat32(b64);
  assert.equal(decoded.length, samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    assert.ok(Math.abs(decoded[i] - samples[i]) < 0.002);
  }
});

test('encodeMicFloat32ToBase64Pcm16 produces decodable base64 PCM at target 16kHz', () => {
  const micSamples = new Float32Array(3200);
  for (let i = 0; i < micSamples.length; i += 1) {
    micSamples[i] = Math.sin((i / 32000) * Math.PI * 2 * 440) * 0.4;
  }
  const b64 = encodeMicFloat32ToBase64Pcm16(micSamples, 32000);
  const decoded = pcm16Base64ToFloat32(b64);
  assert.equal(decoded.length, 1600);
});
