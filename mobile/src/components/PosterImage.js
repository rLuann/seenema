import { useEffect, useState } from "react";
import { Image, View, Text, StyleSheet } from "react-native";
import { resolveMediaUrl } from "../services/api";
import { colors } from "../theme/colors";

export default function PosterImage({ path, style }) {
  const uri = resolveMediaUrl(path);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    setFalhou(false);
  }, [uri]);

  if (!uri || falhou) {
    return (
      <View style={[styles.fallback, style]}>
        <Text style={styles.brand}>SEEnema</Text>
        <Text style={styles.sub}>Sem pôster</Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={[styles.image, style]}
      resizeMode="cover"
      onError={() => setFalhou(true)}
    />
  );
}

const styles = StyleSheet.create({
  image: {
    backgroundColor: colors.bg,
  },
  fallback: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
    padding: 8,
  },
  brand: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: "bold",
  },
  sub: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
});