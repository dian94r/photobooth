import type { IPrinterService, PrintOptions, PrintResult } from "./types";

export class QZTrayAdapter implements IPrinterService {
  private qzInstance: any = null;
  private isConnecting: boolean = false;

  private async getQz(): Promise<any> {
    if (typeof window === "undefined") {
      throw new Error("QZ Tray hanya dapat digunakan di browser.");
    }

    if (!this.qzInstance) {
      try {
        // Dynamic import to avoid SSR errors
        const qzModule = await import("qz-tray");
        this.qzInstance = qzModule.default || qzModule;
      } catch (error: any) {
        this.qzInstance = null;
        throw new Error(
          "QZ Tray tidak tersedia di browser ini. Pastikan aplikasi QZ Tray sudah terinstall dan berjalan.",
        );
      }
    }

    if (!this.qzInstance || typeof this.qzInstance !== "object") {
      throw new Error(
        "QZ Tray tidak bisa dimuat dengan benar. Periksa instalasi dan status aplikasinya.",
      );
    }

    if (
      !this.qzInstance.websocket ||
      !this.qzInstance.printers ||
      !this.qzInstance.configs ||
      !this.qzInstance.print
    ) {
      throw new Error(
        "Integrasi QZ Tray tidak lengkap. Periksa versi QZ Tray yang terinstall.",
      );
    }

    return this.qzInstance;
  }

  public isConnected(): boolean {
    if (!this.qzInstance) return false;
    try {
      return Boolean(this.qzInstance.websocket?.isActive?.());
    } catch {
      return false;
    }
  }

  public async connect(): Promise<boolean> {
    if (this.isConnected()) {
      return true;
    }

    if (this.isConnecting) {
      // Avoid parallel simultaneous connect calls
      return false;
    }

    this.isConnecting = true;
    try {
      const qz = await this.getQz();

      if (qz.websocket?.isActive?.()) {
        this.isConnecting = false;
        return true;
      }

      // Connect with reasonable retry/timeout
      await qz.websocket.connect({
        retries: 1,
        delay: 1,
      });

      this.isConnecting = false;
      return true;
    } catch (err: any) {
      this.isConnecting = false;
      console.warn(
        "[QZTrayAdapter] Connection attempt failed:",
        err?.message || err,
      );
      return false;
    }
  }

  public async disconnect(): Promise<void> {
    if (!this.qzInstance) return;
    try {
      if (this.qzInstance.websocket?.isActive?.()) {
        await this.qzInstance.websocket.disconnect();
      }
    } catch (err) {
      console.warn("[QZTrayAdapter] Disconnect error:", err);
    }
  }

  public async findPrinters(): Promise<string[]> {
    const qz = await this.getQz();

    if (!this.isConnected()) {
      const connected = await this.connect();
      if (!connected) {
        throw new Error(
          "Tidak dapat terhubung ke QZ Tray. Pastikan aplikasi QZ Tray sedang berjalan di komputer ini.",
        );
      }
    }

    try {
      const printers = await qz.printers.find();
      if (Array.isArray(printers)) {
        return printers;
      }
      return printers ? [printers] : [];
    } catch (err: any) {
      throw new Error(`Gagal memuat daftar printer: ${err?.message || err}`);
    }
  }

  public async getDefaultPrinter(): Promise<string | null> {
    const qz = await this.getQz();

    if (!this.isConnected()) {
      const connected = await this.connect();
      if (!connected) return null;
    }

    try {
      const defaultPrinter = await qz.printers.getDefault();
      return defaultPrinter || null;
    } catch {
      return null;
    }
  }

  public async testPrint(printerName: string): Promise<PrintResult> {
    if (!printerName) {
      return {
        success: false,
        message:
          "Printer belum dipilih. Silakan pilih printer terlebih dahulu.",
      };
    }

    const qz = await this.getQz();

    if (!this.isConnected()) {
      const connected = await this.connect();
      if (!connected) {
        return {
          success: false,
          message:
            "QZ Tray tidak aktif. Pastikan QZ Tray sudah terinstall dan berjalan di komputer.",
        };
      }
    }

    try {
      const now = new Date();
      const timestamp = now.toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "medium",
      });

      // Generate a clean HTML test print slip formatted for photo/receipt printing
      const testHtml = `
        <div style="font-family: Arial, sans-serif; padding: 20px; text-align: center; border: 2px dashed #4338ca; max-width: 380px; margin: 0 auto;">
          <h2 style="color: #4338ca; margin-bottom: 6px;">PHOTOBOOTH PLATFORM</h2>
          <p style="font-size: 13px; color: #555; margin-top: 0;">Test Print Uji Komunikasi QZ Tray</p>
          <hr style="border: 0; border-top: 1px solid #ddd; margin: 15px 0;" />
          <div style="text-align: left; font-size: 13px; line-height: 1.6;">
            <div><strong>Printer:</strong> ${printerName}</div>
            <div><strong>Waktu Cetak:</strong> ${timestamp}</div>
            <div><strong>Status:</strong> <span style="color: #16a34a; font-weight: bold;">BERHASIL</span></div>
            <div><strong>Protocol:</strong> QZ Tray WebSocket Bridge</div>
          </div>
          <hr style="border: 0; border-top: 1px solid #ddd; margin: 15px 0;" />
          <p style="font-size: 12px; color: #777;">
            Komunikasi antara website Photobooth dan printer lokal Anda telah berfungsi secara optimal.
          </p>
        </div>
      `;

      const config = qz.configs.create(printerName, {
        copies: 1,
        scaleContent: true,
      });

      const printData = [
        {
          type: "pixel",
          format: "html",
          flavor: "plain",
          data: testHtml,
        },
      ];

      await qz.print(config, printData);

      return {
        success: true,
        message: `Test print berhasil dikirim ke printer "${printerName}".`,
      };
    } catch (err: any) {
      console.error("[QZTrayAdapter] Test print error:", err);
      return {
        success: false,
        message: `Test print gagal: ${err?.message || "Periksa apakah printer menyala dan terhubung."}`,
        error: String(err),
      };
    }
  }

  public async printImage(
    printerName: string,
    imageBase64OrUrl: string,
    options?: PrintOptions,
  ): Promise<PrintResult> {
    if (!printerName) {
      return {
        success: false,
        message: "Printer tujuan belum dipilih.",
      };
    }

    if (!imageBase64OrUrl) {
      return {
        success: false,
        message: "Data gambar foto tidak ditemukan untuk dicetak.",
      };
    }

    const qz = await this.getQz();

    if (!this.isConnected()) {
      const connected = await this.connect();
      if (!connected) {
        return {
          success: false,
          message:
            "QZ Tray tidak aktif. Pastikan QZ Tray berjalan di komputer photobooth.",
        };
      }
    }

    try {
      const config = qz.configs.create(printerName, {
        copies: options?.copies || 1,
        scaleContent: options?.scaleContent ?? true,
        jobName: options?.jobName || "Photobooth Print Job",
        rasterize: options?.rasterize ?? true,
        ...(options?.size ? { size: options.size } : {}),
      });

      let printData: any[];

      // Handle data URL (data:image/jpeg;base64,...) or raw base64 or URL
      if (imageBase64OrUrl.startsWith("data:image/")) {
        const base64Clean = imageBase64OrUrl.split(",")[1];
        printData = [
          {
            type: "pixel",
            format: "image",
            flavor: "base64",
            data: base64Clean,
          },
        ];
      } else if (
        imageBase64OrUrl.startsWith("http://") ||
        imageBase64OrUrl.startsWith("https://")
      ) {
        printData = [
          {
            type: "pixel",
            format: "image",
            flavor: "file",
            data: imageBase64OrUrl,
          },
        ];
      } else {
        // Assume raw base64
        printData = [
          {
            type: "pixel",
            format: "image",
            flavor: "base64",
            data: imageBase64OrUrl,
          },
        ];
      }

      await qz.print(config, printData);

      return {
        success: true,
        message: `Foto berhasil dikirim ke printer "${printerName}".`,
      };
    } catch (err: any) {
      console.error("[QZTrayAdapter] Print image error:", err);
      return {
        success: false,
        message: `Proses cetak foto gagal: ${err?.message || "Periksa status printer lokal."}`,
        error: String(err),
      };
    }
  }
}

// Export singleton adapter
export const qzAdapter = new QZTrayAdapter();
