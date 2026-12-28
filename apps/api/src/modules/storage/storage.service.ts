import { Readable } from 'node:stream';
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type Env } from '../../config/env';

export interface StoredFile {
  /** Where the file lives in the bucket, e.g. "registrations/<id>/payment-proof.pdf". */
  key: string;
}

/**
 * Private file storage on an S3-compatible bucket (SeaweedFS in development).
 * Nothing stored here is public: the API reads files back for users who are
 * allowed to see them. Outside production a missing bucket is created on
 * first use, so a fresh `docker compose up` needs no setup.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly createMissingBucket: boolean;
  private bucketReady: Promise<void> | null = null;

  constructor(config: ConfigService<Env, true>) {
    this.client = new S3Client({
      endpoint: config.get('S3_ENDPOINT', { infer: true }),
      region: config.get('S3_REGION', { infer: true }),
      forcePathStyle: config.get('S3_FORCE_PATH_STYLE', { infer: true }),
      credentials: {
        accessKeyId: config.get('S3_ACCESS_KEY_ID', { infer: true }),
        secretAccessKey: config.get('S3_SECRET_ACCESS_KEY', { infer: true }),
      },
    });
    this.bucket = config.get('S3_BUCKET', { infer: true });
    this.createMissingBucket = config.get('NODE_ENV', { infer: true }) !== 'production';
  }

  async put(key: string, body: Buffer, contentType: string): Promise<StoredFile> {
    await this.ensureBucket();
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }),
    );
    this.logger.log(`Stored ${key} (${body.length} bytes)`);
    return { key };
  }

  /** Removes a stored file (used to clean up after a failed save); missing files are fine. */
  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  /**
   * Reads a stored file back as a stream, or null when it is not there.
   * Callers check that the user may see it first: nothing here is public.
   */
  async get(key: string): Promise<{ body: Readable; contentType: string; size?: number } | null> {
    try {
      const object = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      if (!(object.Body instanceof Readable)) return null;
      return {
        body: object.Body,
        contentType: object.ContentType ?? 'application/octet-stream',
        size: object.ContentLength,
      };
    } catch (error) {
      if (error instanceof NoSuchKey) return null;
      throw error;
    }
  }

  private ensureBucket(): Promise<void> {
    if (!this.createMissingBucket) return Promise.resolve();
    this.bucketReady ??= this.client
      .send(new HeadBucketCommand({ Bucket: this.bucket }))
      .then(
        () => undefined,
        async () => {
          await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
          this.logger.log(`Created bucket ${this.bucket}`);
        },
      )
      .catch((error: unknown) => {
        // Try again on the next upload rather than caching the failure.
        this.bucketReady = null;
        throw error;
      });
    return this.bucketReady;
  }
}
