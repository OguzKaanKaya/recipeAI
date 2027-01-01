import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { getStrings } from '../hooks/useStrings';

/** Longest side of the photo that is sent: enough to recognize food, and quick to upload. */
const MAX_SIDE = 1024;

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [4, 3],
  quality: 1, // compressed once, in toSmallJpeg
};

/** Scales the chosen photo down and returns it as a base64-encoded JPEG. */
async function toSmallJpeg(result: ImagePicker.ImagePickerResult): Promise<string> {
  if (result.canceled || !result.assets?.[0]) {
    throw new Error('iptal');
  }
  const { uri, width, height } = result.assets[0];
  try {
    const context = ImageManipulator.manipulate(uri);
    if (Math.max(width, height) > MAX_SIDE) {
      context.resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE });
    }
    const image = await context.renderAsync();
    const { base64 } = await image.saveAsync({ base64: true, compress: 0.8, format: SaveFormat.JPEG });
    if (!base64) throw new Error('No base64 data.');
    return base64;
  } catch (err) {
    console.error('[camera] The photo could not be prepared:', err);
    throw new Error(getStrings().camera.processError);
  }
}

export const cameraService = {
  requestPermission: async (): Promise<boolean> => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    return status === 'granted';
  },

  // Opens the device camera and returns base64-encoded JPEG data.
  captureFood: async (): Promise<string> => {
    const result = await ImagePicker.launchCameraAsync(PICKER_OPTIONS);
    return toSmallJpeg(result);
  },

  // Opens the photo library and returns base64-encoded JPEG data.
  pickFromGallery: async (): Promise<string> => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      throw new Error(getStrings().camera.galleryPermission);
    }
    const result = await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
    return toSmallJpeg(result);
  },
};
