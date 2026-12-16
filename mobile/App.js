import { useEffect, useState } from "react";
import { Pressable, Text, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { auth } from "./src/services/auth";
import { colors } from "./src/theme/colors";

import LoginScreen from "./src/screens/LoginScreen";
import CatalogoScreen from "./src/screens/CatalogoScreen";
import DetalhesObraScreen from "./src/screens/DetalhesObraScreen";
import FormObraScreen from "./src/screens/FormObraScreen";
import EstatisticasScreen from "./src/screens/EstatisticasScreen";

const Stack = createNativeStackNavigator();

export default function App() {
  const [logado, setLogado] = useState(auth.isAuthenticated());

  useEffect(() => {
    return auth.subscribe(() => {
      setLogado(auth.isAuthenticated());
    });
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <NavigationContainer>
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: colors.card },
            headerTintColor: colors.text,
            headerTitleStyle: { fontWeight: "bold" },
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          {!logado ? (
            <Stack.Screen
              name="Login"
              component={LoginScreen}
              options={{ headerShown: false }}
            />
          ) : (
            <>
              <Stack.Screen
                name="Catalogo"
                component={CatalogoScreen}
                options={({ navigation }) => ({
                  title: "SEEnema",
                  headerRight: () => (
                    <Pressable
                      onPress={() => navigation.navigate("FormObra")}
                      style={styles.headerBtn}
                    >
                      <Text style={styles.headerBtnText}>+ Nova</Text>
                    </Pressable>
                  ),
                })}
              />
              <Stack.Screen
                name="DetalhesObra"
                component={DetalhesObraScreen}
                options={({ route }) => ({
                  title: route.params?.titulo || "Detalhes",
                })}
              />
              <Stack.Screen
                name="FormObra"
                component={FormObraScreen}
                options={{ title: "Nova Obra" }}
              />
              <Stack.Screen
                name="Estatisticas"
                component={EstatisticasScreen}
                options={{ title: "Estatísticas" }}
              />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  headerBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  headerBtnText: {
    color: colors.text,
    fontWeight: "bold",
    fontSize: 13,
  },
});