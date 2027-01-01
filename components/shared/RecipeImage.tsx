import React, { useCallback, useEffect, useState } from 'react';
import { Image, ImageStyle, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../constants/colors';

interface Props {
  imageUrl?: string | null;
  style?: StyleProp<ViewStyle>;
  iconSize?: number;
}

/** API fotoğraf adresini `/images/...` olarak verir; başına sunucu adresi eklenir. */
const toUri = (imageUrl: string) =>
  imageUrl.startsWith('/')
    ? `${(process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '')}${imageUrl}`
    : imageUrl;

/**
 * Tarifin fotoğrafı. Fotoğraf yoksa (ör. AI önerileri) ya da yüklenemezse
 * bej zemin üzerinde sade bir simge gösterir.
 */
const RecipeImage = React.memo(({ imageUrl, style, iconSize = 22 }: Props) => {
  const [failed, setFailed] = useState(false);
  const handleError = useCallback(() => setFailed(true), []);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  if (imageUrl && !failed) {
    return (
      <Image
        source={{ uri: toUri(imageUrl) }}
        onError={handleError}
        style={[styles.image, style as StyleProp<ImageStyle>]}
        resizeMode="cover"
        accessible={false}
      />
    );
  }

  return (
    <View style={[styles.placeholder, style]}>
      <MaterialCommunityIcons name="silverware-fork-knife" size={iconSize} color={colors.accent} />
    </View>
  );
});

RecipeImage.displayName = 'RecipeImage';

const styles = StyleSheet.create({
  image: {
    backgroundColor: colors.plate,
  },
  placeholder: {
    backgroundColor: colors.plate,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
});

export default RecipeImage;
