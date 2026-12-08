import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const login = () => {
  return (
    <SafeAreaView
      style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
    >
      <View>
        <Text>Login Screen</Text>
      </View>
    </SafeAreaView>
  );
};

export default login;
