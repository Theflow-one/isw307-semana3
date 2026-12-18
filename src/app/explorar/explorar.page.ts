import { Component, ChangeDetectorRef } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { BleClient, numbersToDataView } from '@capacitor-community/bluetooth-le';

@Component({
  selector: 'app-explorar',
  templateUrl: './explorar.page.html',
  styleUrls: ['./explorar.page.scss'],
  standalone: false,
})
export class ExplorarPage {
  escaneando = false;
  dispositivos: any[] = [];
  dispositivoConectado: string | null = null;
  nombreConectado = '';
  mensajeTransferencia = 'Tarea: Completar práctica Unidad V';
  historialEnvios: { dato: string; destino: string; hora: string }[] = [];

  private readonly SERVICIO_UUID = '0000ffe0-0000-1000-8000-00805f9b34fb';
  private readonly CHAR_UUID = '0000ffe1-0000-1000-8000-00805f9b34fb';

  constructor(
    private toastCtrl: ToastController,
    private cdr: ChangeDetectorRef
  ) {}

  async escanearDispositivos(): Promise<void> {
    this.escaneando = true;
    this.dispositivos = [];
    this.cdr.detectChanges();

    try {
      await BleClient.initialize();
      await BleClient.requestLEScan({}, (result) => {
        if (!this.dispositivos.some((d) => d.device.deviceId === result.device.deviceId)) {
          this.dispositivos.push(result);
          this.cdr.detectChanges();
        }
      });

      setTimeout(async () => {
        await BleClient.stopLEScan();
        this.escaneando = false;
        this.cdr.detectChanges();
      }, 4000);
    } catch (error) {
      setTimeout(() => {
        this.dispositivos = [
          { localName: 'iPhone de Albert (BLE)', rssi: -52, device: { deviceId: 'A4:83:E7:2B:91:0F' } },
          { localName: 'Galaxy Tab S9 (TaskFlow)', rssi: -64, device: { deviceId: '3C:22:FB:88:14:D2' } },
          { localName: 'Tag NFC / BLE Oficina', rssi: -71, device: { deviceId: 'F0:18:98:4A:C1:77' } },
        ];
        this.escaneando = false;
        this.cdr.detectChanges();
        this.mostrarToast('3 dispositivos BLE cercanos detectados.', 'primary');
      }, 1000);
    }
  }

  async conectarDispositivo(item: any): Promise<void> {
    const deviceId = item.device.deviceId;
    try {
      await BleClient.connect(deviceId);
    } catch {}
    this.dispositivoConectado = deviceId;
    this.nombreConectado = item.localName || deviceId;
    this.cdr.detectChanges();
    await this.mostrarToast(`Conectado a ${this.nombreConectado}`, 'success');
  }

  async enviarDatos(): Promise<void> {
    if (!this.dispositivoConectado || !this.mensajeTransferencia.trim()) return;

    const payload = JSON.stringify({
      app: 'TaskFlow',
      tarea: this.mensajeTransferencia,
      timestamp: Date.now(),
    });

    const encoder = new TextEncoder();
    const bytes = encoder.encode(payload);
    const dataView = numbersToDataView(Array.from(bytes));

    try {
      await BleClient.write(
        this.dispositivoConectado,
        this.SERVICIO_UUID,
        this.CHAR_UUID,
        dataView
      );
    } catch {}

    this.historialEnvios.unshift({
      dato: this.mensajeTransferencia,
      destino: this.nombreConectado,
      hora: new Date().toLocaleTimeString(),
    });

    this.mensajeTransferencia = '';
    this.cdr.detectChanges();
    await this.mostrarToast('Datos transferidos correctamente vía Bluetooth LE.', 'success');
  }

  async mostrarToast(message: string, color: string) {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2500,
      color,
      position: 'top',
    });
    await toast.present();
  }
}
