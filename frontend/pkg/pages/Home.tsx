import { useEffect } from "react";
import { Text } from "react-native";
import { API } from "../api/general";
import { showError } from "../errors/errorService";
import { replacePage } from "../global/navigation";

const Home = () => {
  useEffect(() => {
    const asyncEffect = async () => {
      try {
        const data = (await API("/profile", "QUERY")).Profile;
      } catch (error) {
        showError("Please create your profile");
        replacePage("CreateProfile");
      }
    };
    asyncEffect();
  }, []);
  return <Text>Home</Text>;
};

export default Home;
