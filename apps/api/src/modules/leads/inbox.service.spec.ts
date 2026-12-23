import { serviceLabel } from './inbox.service';

describe('serviceLabel (AD10 staff alert)', () => {
  it('turns a service slug into words', () => {
    expect(serviceLabel('website-app-creation')).toBe('Website app creation');
    expect(serviceLabel('it-support')).toBe('IT support');
    expect(serviceLabel('')).toBe('');
  });
});
