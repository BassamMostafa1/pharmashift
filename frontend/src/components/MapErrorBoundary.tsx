import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "./ui/button";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
}

export class MapErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(_: Error): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Leaflet Map Error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="h-[400px] w-full flex flex-col items-center justify-center bg-muted/20 border border-dashed border-red-200 rounded-3xl p-8 text-center space-y-4">
          <div className="p-4 bg-red-50 rounded-full text-red-500">
            <AlertCircle size={40} />
          </div>
          <div>
            <h3 className="text-lg font-bold">Map failed to load</h3>
            <p className="text-sm text-muted-foreground max-w-xs mx-auto">
              This might be due to invalid location visibility or an internet connectivity issue.
            </p>
          </div>
          <Button 
            variant="outline" 
            onClick={() => this.setState({ hasError: false })}
            className="flex items-center gap-2"
          >
            <RefreshCw size={16} /> Try Reloading Map
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
