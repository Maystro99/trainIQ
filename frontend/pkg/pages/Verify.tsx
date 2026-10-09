import { Button, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../App";
import { useState } from "react";
import { API } from "../api/general";
import { navigatePage } from "../global/navigation";

type Props = NativeStackScreenProps<RootStackParamList, "Verify">;

const Verify = ({ route }: Props) => {
  const email = route?.params?.email;
  const [token, setToken] = useState("");
  const sendData = () => {
    try {
      const data = API("/verify", "POST", { email, token });
      navigatePage("Login")
    } catch (error) {
      console.log(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <View>
      <Text>Enter the code sent to {email}</Text>
      <TextInput placeholder="Code" value={token} onChangeText={setToken} />
      <Button title="Verify" onPress={sendData} />
    </View>
  );
};

export default Verify;
