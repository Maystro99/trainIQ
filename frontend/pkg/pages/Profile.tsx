import { useEffect, useState } from "react";
import { Text } from "react-native";
import { API } from "../api/general";

const Profile = () => {
  const [profile, setProfile] = useState({});
  useEffect(() => {
    const asycnEffect = async () => {
      const data = (await API("/profile", "QUERY")).Profile;
      setProfile(data);
      try {
      } catch (error) {}
    };
    asycnEffect();
  }, []);
  return (
    <Text>
      {Object.entries(profile).map(([Key, value]) => (
        <Text key={Key}>
          {Key}:{String(value)}
        </Text>
      ))}
    </Text>
  );
};

export default Profile;
