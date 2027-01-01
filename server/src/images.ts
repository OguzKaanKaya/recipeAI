import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export const SIGNED_URL_SECONDS = 3600;

export type SignImage = (key: string) => Promise<string>;

/** Railway buckets are private, so images are served through short-lived signed links. */
export function createImageSigner(env: NodeJS.ProcessEnv = process.env): SignImage | null {
  const { BUCKET, ACCESS_KEY_ID, SECRET_ACCESS_KEY, REGION, ENDPOINT } = env;
  if (!BUCKET || !ACCESS_KEY_ID || !SECRET_ACCESS_KEY || !ENDPOINT) return null;

  const client = new S3Client({
    region: REGION || 'auto',
    endpoint: ENDPOINT,
    credentials: { accessKeyId: ACCESS_KEY_ID, secretAccessKey: SECRET_ACCESS_KEY },
  });
  return (key) =>
    getSignedUrl(client, new GetObjectCommand({ Bucket: BUCKET, Key: key }), {
      expiresIn: SIGNED_URL_SECONDS,
    });
}
