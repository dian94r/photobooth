import { CameraState } from '@photobooth/shared';
import { ICameraAdapter, CameraDeviceInfo, CaptureResult } from './camera-manager';

export class WebcamAdapter implements ICameraAdapter {
  private status: CameraState = CameraState.DISCONNECTED;
  private connectedDeviceId: string | null = null;

  public async init(): Promise<void> {
    this.status = CameraState.DISCONNECTED;
  }

  public async listDevices(): Promise<CameraDeviceInfo[]> {
    return [
      {
        id: 'webcam-facetime-hd',
        name: 'FaceTime HD Camera (Built-in)',
        type: 'WEBCAM',
        isAvailable: true
      },
      {
        id: 'webcam-logitech-c920',
        name: 'Logitech HD Pro Webcam C920',
        type: 'WEBCAM',
        isAvailable: true
      }
    ];
  }

  public async connect(deviceId: string): Promise<boolean> {
    this.connectedDeviceId = deviceId;
    this.status = CameraState.READY;
    return true;
  }

  public async startPreview(_streamTarget?: unknown): Promise<void> {
    this.status = CameraState.STREAMING;
  }

  public async capture(): Promise<CaptureResult> {
    return {
      filePath: `/tmp/capture_${Date.now()}.jpg`,
      width: 1920,
      height: 1080,
      format: 'jpeg',
      timestamp: new Date().toISOString()
    };
  }

  public async disconnect(): Promise<void> {
    this.connectedDeviceId = null;
    this.status = CameraState.DISCONNECTED;
  }

  public getStatus(): CameraState {
    return this.status;
  }
}
