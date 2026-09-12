import { CameraState } from '@photobooth/shared';
import { ICameraAdapter, CameraDeviceInfo, CaptureResult } from './camera-manager';

export class SmartphoneCameraAdapter implements ICameraAdapter {
  private status: CameraState = CameraState.DISCONNECTED;
  private endpointUrl: string | null = null;

  public async init(): Promise<void> {
    this.status = CameraState.DISCONNECTED;
  }

  public async listDevices(): Promise<CameraDeviceInfo[]> {
    return [
      {
        id: 'phone-cam-airplay',
        name: 'iPhone Continuity Camera',
        type: 'SMARTPHONE',
        isAvailable: true
      },
      {
        id: 'phone-cam-ip',
        name: 'IP Webcam / RTSP Mobile Stream',
        type: 'SMARTPHONE',
        isAvailable: true
      }
    ];
  }

  public async connect(deviceId: string): Promise<boolean> {
    this.endpointUrl = deviceId;
    this.status = CameraState.READY;
    return true;
  }

  public async startPreview(): Promise<void> {
    this.status = CameraState.STREAMING;
  }

  public async capture(): Promise<CaptureResult> {
    return {
      filePath: `/tmp/phone_capture_${Date.now()}.jpg`,
      width: 1920,
      height: 1440,
      format: 'jpeg',
      timestamp: new Date().toISOString()
    };
  }

  public async disconnect(): Promise<void> {
    this.status = CameraState.DISCONNECTED;
  }

  public getStatus(): CameraState {
    return this.status;
  }
}
