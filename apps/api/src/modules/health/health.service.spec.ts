import { type DataSource } from 'typeorm';
import { HealthService } from './health.service';

describe('HealthService', () => {
  const serviceWith = (query: jest.Mock) => new HealthService({ query } as unknown as DataSource);

  it('reports ok when the database answers', async () => {
    const result = await serviceWith(jest.fn().mockResolvedValue([{ '?column?': 1 }])).check();
    expect(result).toMatchObject({ status: 'ok', database: 'up' });
  });

  it('reports an error when the database is unreachable', async () => {
    const result = await serviceWith(
      jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    ).check();
    expect(result).toMatchObject({ status: 'error', database: 'down' });
  });
});
