import { describe, expect, it } from 'vitest';
import { imageSignature, reusablePhotoLicense, photoKeySchema, photoCandidateSchema } from '@/lib/stadium-photo-library';
describe('stored stadium photo rules', () => {
  it('accepts the two photo views only', () => {
    expect(photoKeySchema.safeParse({ teamName: 'Detroit Red Wings', view: 'interior' }).success).toBe(true);
    expect(photoKeySchema.safeParse({ teamName: 'Detroit Red Wings', view: 'portrait' }).success).toBe(false);
  });
  it('requires credits and license on stored replacement candidates', () => {
    const photo = { storage_path: 'team/interior/a.jpg', venue: 'Arena', credit: 'Photographer', license: 'CC BY 4.0', source: '', license_url: '', original_url: '', quality_score: 0 };
    expect(photoCandidateSchema.safeParse(photo).success).toBe(true);
    expect(photoCandidateSchema.safeParse({ ...photo, credit: '' }).success).toBe(false);
    expect(photoCandidateSchema.safeParse({ ...photo, license: '' }).success).toBe(false);
  });
  it('excludes copyrighted and noncommercial-only images', () => {
    expect(reusablePhotoLicense('CC BY-SA 4.0')).toBe(true);
    expect(reusablePhotoLicense('Public domain')).toBe(true);
    expect(reusablePhotoLicense('CC BY-NC 4.0')).toBe(false);
    expect(reusablePhotoLicense('All rights reserved')).toBe(false);
  });
  it('checks the file signature instead of trusting the file extension', () => {
    expect(imageSignature(new Uint8Array([255,216,255,0]))).toBe('image/jpeg');
    expect(imageSignature(new TextEncoder().encode('<svg onload="alert(1)">'))).toBe(null);
  });
});