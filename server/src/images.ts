import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export const SIGNED_URL_SECONDS = 3600;

export type SignImage = (key: string) => Promise<string>;
export type PutImage = (key: string, body: Uint8Array) => Promise<void>;

/** Connects to the Railway Bucket, or returns null when its variables are not set. */
function connect(env: NodeJS.ProcessEnv): { client: S3Client; bucket: string } | null {
  const { BUCKET, ACCESS_KEY_ID, SECRET_ACCESS_KEY, REGION, ENDPOINT } = env;
  if (!BUCKET || !ACCESS_KEY_ID || !SECRET_ACCESS_KEY || !ENDPOINT) return null;
  const client = new S3Client({
    region: REGION || 'auto',
    endpoint: ENDPOINT,
    credentials: { accessKeyId: ACCESS_KEY_ID, secretAccessKey: SECRET_ACCESS_KEY },
  });
  return { client, bucket: BUCKET };
}

/** Railway buckets are private, so images are served through short-lived signed links. */
export function createImageSigner(env: NodeJS.ProcessEnv = process.env): SignImage | null {
  const s3 = connect(env);
  if (!s3) return null;
  return (key) =>
    getSignedUrl(s3.client, new GetObjectCommand({ Bucket: s3.bucket, Key: key }), {
      expiresIn: SIGNED_URL_SECONDS,
    });
}

export function createImageUploader(env: NodeJS.ProcessEnv = process.env): PutImage | null {
  const s3 = connect(env);
  if (!s3) return null;
  return async (key, body) => {
    await s3.client.send(
      new PutObjectCommand({ Bucket: s3.bucket, Key: key, Body: body, ContentType: 'image/jpeg' })
    );
  };
}
