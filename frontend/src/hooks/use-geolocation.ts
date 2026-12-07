import { useState } from "react";
import { useToast } from "./use-toast";

export const useGeolocation = () => {
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const getPosition = () => {
    return new Promise<{ latitude: number; longitude: number }>((resolve, reject) => {
      if (!("geolocation" in navigator)) {
        toast({
          variant: "destructive",
          title: "Geolocation not supported",
          description: "Your browser does not support geolocation.",
        });
        reject(new Error("Not supported"));
        return;
      }

      setLoading(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const newCoords = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          };
          setCoords(newCoords);
          setLoading(false);
          resolve(newCoords);
        },
        (err) => {
          setLoading(false);
          toast({
            variant: "destructive",
            title: "Location Access Denied",
            description: "Please enable location permissions in your browser settings.",
          });
          reject(err);
        }
      );
    });
  };

  return { coords, loading, getPosition };
};
