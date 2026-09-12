import { CameraState } from '@photobooth/shared';

export interface CameraDeviceInfo {
  id: string;
  name: string;
  type: 'WEBCAM' | 'DSLR' | 'SMARTPHONE';
  model?: string;
  isAvailable: boolean;
}

export interface CaptureResult {
  filePath: string;
  width: number;
  height: number;
  format: 'jpeg' | 'png' | 'raw';
  timestamp: string;
}

export interface ICameraAdapter {
  init(): Promise<void>;
  listDevices(): Promise<CameraDeviceInfo[]>;
  connect(deviceId: string): Promise<boolean>;
  startPreview(streamTarget?: unknown): Promise<void>;
  capture(): Promise<CaptureResult>;
  disconnect(): Promise<void>;
  getStatus(): CameraState;
}

export class CameraManager {
  private activeAdapter: ICameraAdapter | null = null;
  private currentDeviceId: string | null = null;
  private status: CameraState = CameraState.DISCONNECTED;

  constructor(private adapters: Record<string, ICameraAdapter>) {}

  public async listAllDevices(): Promise<CameraDeviceInfo[]> {
    const devices: CameraDeviceInfo[] = [];
    for (const [_, adapter] of Object.entries(this.adapters)) {
      try {
        const found = await adapter.listDevices();
        devices.push(...found);
      } catch (err) {
        console.error('[CameraManager] Error listing devices:', err);
      }
    }
    return devices;
  }

  public async selectDevice(deviceId: string, type: 'WEBCAM' | 'DSLR' | 'SMARTPHONE'): Promise<boolean> {
    const adapter = this.adapters[type];
    if (!adapter) {
      throw new Error(`Unsupported camera type: ${type}`);
    }

    if (this.activeAdapter && this.activeAdapter !== adapter) {
      await this.activeAdapter.disconnect();
    }

    this.activeAdapter = adapter;
    this.currentDeviceId = deviceId;
    this.status = CameraState.CONNECTING;

    const success = await adapter.connect(deviceId);
    this.status = success ? CameraState.READY : CameraState.ERROR;
    return success;
  }

  public async capture(): Promise<CaptureResult> {
    if (!this.activeAdapter || this.status !== CameraState.READY) {
      throw new Error('Camera is not ready for capture');
    }

    this.status = CameraState.CAPTURING;
    try {
      const result = await this.activeAdapter.capture();
      this.status = CameraState.READY;
      return result;
    } catch (err) {
      this.status = CameraState.ERROR;
      throw err;
    }
  }

  public getStatus(): CameraState {
    return this.status;
  }

  public async reconnect(): Promise<boolean> {
    if (this.currentDeviceId && this.activeAdapter) {
      return this.activeAdapter.connect(this.currentDeviceId);
    }
    return false;
  }
}
