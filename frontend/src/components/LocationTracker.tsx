import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { pharmacist, pharmacy } from "@/lib/api";
import { useGeolocation } from "@/hooks/use-geolocation";

// Background component that periodically syncs user's physical location with the backend
export const LocationTracker = () => {
  const { user } = useAuth();
  const { getPosition } = useGeolocation();

  useEffect(() => {
    if (!user) return;

    const initLocationSync = async () => {
      try {
        // Request current GPS coordinates
        const position = await getPosition();
        const { latitude, longitude } = position;
        
        // Update profile based on user role (Owner vs Pharmacist)
        if (user.role.toLowerCase() === "pharmacist") {
          await pharmacist.updateProfile({ latitude, longitude });
        } else if (user.role.toLowerCase() === "owner") {
           // For owners, sync coordinates to their primary pharmacy location if missing
           const data = await pharmacy.getMy();
           if (data && (!data.latitude || !data.longitude)) {
             await pharmacy.updateMy({ latitude, longitude });
           }
        }
      } catch (error) {
        // Silent failure for background sync to avoid disrupting the user experience
        console.debug("Background location sync skipped:", error);
      }
    };

    initLocationSync();
  }, [user, getPosition]);

  return null;
};
