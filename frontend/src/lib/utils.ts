import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatShiftDuration(startTime: string, endTime: string): string {
  if (!startTime || !endTime) return "";
  
  try {
    const parseTime = (timeStr: string) => {
      const [hours, minutes] = timeStr.split(':').map(Number);
      return new Date(2000, 0, 1, hours || 0, minutes || 0);
    };
    
    const start = parseTime(startTime);
    let end = parseTime(endTime);
    
    if (end < start) {
      end.setDate(end.getDate() + 1);
    }
    
    const diffMs = end.getTime() - start.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    
    if (hours === 0) return `${mins}m`;
    if (mins === 0) return `${hours}h`;
    
    return `${hours}h ${mins}m`;
  } catch (err) {
    return "";
  }
}
