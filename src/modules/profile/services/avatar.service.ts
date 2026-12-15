import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

/** Big enough for a retina avatar, small enough to upload on mobile data. */
const AVATAR_SIZE = 512;

export type PickedAvatar = {
  /** JPEG bytes ready for Supabase Storage. */
  bytes: ArrayBuffer;
  /** Local file URI, for an immediate preview if one is ever needed. */
  previewUri: string;
};

/**
 * Opens the photo library with a square crop, resizes to 512px and
 * returns compressed JPEG bytes. Returns `null` when the picker is
 * dismissed.
 */
export async function pickAvatar(): Promise<PickedAvatar | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.8,
  });

  if (result.canceled) {
    return null;
  }

  const asset = result.assets[0];
  const context = ImageManipulator.manipulate(asset.uri, {
    // Decode no larger than needed to keep memory flat on big photos.
    maxWidth: 2048,
    maxHeight: 2048,
  });

  context.resize({ width: AVATAR_SIZE, height: null });

  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.8,
  });

  const bytes = await new File(saved.uri).bytes();

  return {
    // Copy exactly this view in case the file read leaves an offset.
    bytes: bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ),
    previewUri: saved.uri,
  };
}
