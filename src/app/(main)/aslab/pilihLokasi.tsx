import { Ionicons } from "@expo/vector-icons";
import {
  Camera,
  Map,
  Marker,
} from "@maplibre/maplibre-react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";

const DEFAULT_COORDINATE: [number, number] = [
  110.4412289,
  -7.0495631,
];

export default function PilihLokasiScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();

  const paramLng = params.longitude;
  const paramLat = params.latitude;

  const initialLng =
    typeof paramLng === "string" && paramLng.trim() !== ""
      ? Number(paramLng)
      : NaN;

  const initialLat =
    typeof paramLat === "string" && paramLat.trim() !== ""
      ? Number(paramLat)
      : NaN;

  const initialCoordinate: [number, number] =
    Number.isFinite(initialLng) &&
    Number.isFinite(initialLat) &&
    (initialLng !== 0 || initialLat !== 0)
      ? [initialLng, initialLat]
      : DEFAULT_COORDINATE;

  const [coordinate, setCoordinate] =
    useState<[number, number]>(initialCoordinate);

  const handleMapPress = (event: any) => {
    const coordinates = event?.nativeEvent?.lngLat;

    if (
      Array.isArray(coordinates) &&
      coordinates.length >= 2
    ) {
      const lng = Number(coordinates[0]);
      const lat = Number(coordinates[1]);

      if (Number.isFinite(lng) && Number.isFinite(lat)) {
        setCoordinate([lng, lat]);
      }
    }
  };

  const handleConfirm = () => {
    if (
      !Number.isFinite(coordinate[0]) ||
      !Number.isFinite(coordinate[1])
    ) {
      Alert.alert(
        "Lokasi tidak valid",
        "Pilih titik lokasi terlebih dahulu."
      );
      return;
    }

    router.dismissTo({
      pathname: "/aslab/lab" as any,
      params: {
        selectedLongitude: String(coordinate[0]),
        selectedLatitude: String(coordinate[1]),
      },
    });
  };

  return (
    <View style={styles.container}>
      {/* MAP */}
      <Map
        style={styles.map}
        mapStyle={MAP_STYLE}
        onPress={handleMapPress}
      >
        <Camera
          initialViewState={{
            center: coordinate,
            zoom: 16,
            pitch: 0,
          }}
        />

        <Marker
          id="selected-location"
          lngLat={coordinate}
        >
          <View style={styles.marker}>
            <Ionicons
              name="location"
              size={38}
              color="#8B5CF6"
            />
          </View>
        </Marker>
      </Map>

      {/* HEADER */}
      <View
        style={[
          styles.header,
          { top: insets.top + 12 },
        ]}
      >
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons
            name="arrow-back"
            size={22}
            color="#FFFFFF"
          />
        </Pressable>

        <View style={styles.headerText}>
          <Text style={styles.title}>
            Pilih Lokasi Laboratorium
          </Text>

          <Text style={styles.subtitle}>
            Tap peta untuk menentukan lokasi
          </Text>
        </View>
      </View>

      {/* COORDINATE PANEL */}
      <View
        style={[
          styles.coordinateCard,
          {
            bottom: insets.bottom + 100,
          },
        ]}
      >
        <View style={styles.coordinateHeader}>
          <View style={styles.coordinateIcon}>
            <Ionicons
              name="location-outline"
              size={20}
              color="#C4A7FF"
            />
          </View>

          <View>
            <Text style={styles.coordinateTitle}>
              Lokasi Terpilih
            </Text>

            <Text style={styles.coordinateLabel}>
              Koordinat titik laboratorium
            </Text>
          </View>
        </View>

        <View style={styles.coordinateDivider} />

        <View style={styles.coordinateRow}>
          <Text style={styles.coordinateKey}>
            Latitude
          </Text>

          <Text style={styles.coordinateValue}>
            {coordinate[1].toFixed(7)}
          </Text>
        </View>

        <View style={styles.coordinateRow}>
          <Text style={styles.coordinateKey}>
            Longitude
          </Text>

          <Text style={styles.coordinateValue}>
            {coordinate[0].toFixed(7)}
          </Text>
        </View>

        <Text style={styles.mapHint}>
          Tap area peta untuk memperbarui titik lokasi
        </Text>
      </View>

      {/* CONFIRM BUTTON */}
      <View
        style={[
          styles.bottomAction,
          {
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <Pressable
          style={styles.confirmButton}
          onPress={handleConfirm}
        >
          <Ionicons
            name="checkmark-circle"
            size={22}
            color="#FFFFFF"
          />

          <Text style={styles.confirmText}>
            Konfirmasi Lokasi
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1E1B3A",
  },

  map: {
    flex: 1,
  },

  header: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#282442",
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#494263",
    elevation: 8,
  },

  backButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#393254",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  headerText: {
    flex: 1,
  },

  title: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },

  subtitle: {
    color: "#A6A2BA",
    fontSize: 12,
    marginTop: 5,
  },

  marker: {
    alignItems: "center",
    justifyContent: "center",
  },

  coordinateCard: {
    position: "absolute",
    left: 16,
    right: 16,
    backgroundColor: "#282442",
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: "#494263",
    elevation: 8,
  },

  coordinateHeader: {
    flexDirection: "row",
    alignItems: "center",
  },

  coordinateIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#393254",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  coordinateTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },

  coordinateLabel: {
    color: "#A6A2BA",
    fontSize: 11,
    marginTop: 4,
  },

  coordinateDivider: {
    height: 1,
    backgroundColor: "#494263",
    marginVertical: 14,
  },

  coordinateRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },

  coordinateKey: {
    color: "#A6A2BA",
    fontSize: 12,
  },

  coordinateValue: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },

  mapHint: {
    color: "#A6A2BA",
    fontSize: 11,
    marginTop: 5,
  },

  bottomAction: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: "rgba(30,27,58,0.92)",
  },

  confirmButton: {
    height: 56,
    borderRadius: 18,
    backgroundColor: "#6D45B5",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    elevation: 5,
  },

  confirmText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});