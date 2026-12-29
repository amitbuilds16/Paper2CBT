import * as ImageManipulator from 'expo-image-manipulator';
import { LocalAsset } from '../models';

export async function prepareImage(asset: LocalAsset, rotation = 0, _crop = false): Promise<LocalAsset> {
  const actions: ImageManipulator.Action[] = [];
  if (rotation) {
    actions.push({ rotate: rotation });
  }
  const rotatedWidth = rotation === 90 || rotation === 270 ? asset.height : asset.width;
  // Only downscale oversized captures; never upscale small images or apply blind margin crops
  // that can go out of bounds after rotation or clip question numbers near page edges.
  if (!rotatedWidth || rotatedWidth > 1800) {
    actions.push({ resize: { width: 1800 } });
  }
  const result = await ImageManipulator.manipulateAsync(
    asset.uri,
    actions,
    { compress: 0.88, format: ImageManipulator.SaveFormat.JPEG },
  );
  if (!result.uri || typeof result.uri !== 'string') {
    throw new Error(`Could not prepare ${asset.name || 'the selected page'} because the image manipulator returned no URI.`);
  }
  const baseName = (asset.name || `page-${Date.now()}`).replace(/\.[^.]+$/, '');
  return { ...asset, uri: result.uri, mimeType: 'image/jpeg', name: `${baseName}.jpg`, width: result.width, height: result.height };
}
