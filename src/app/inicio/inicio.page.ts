import { Component, OnInit, NgZone } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { NetworkService } from '../services/network';
import { OfflineSyncService, TareaOffline } from '../services/offline-sync';

@Component({
  selector: 'app-inicio',
  templateUrl: './inicio.page.html',
  styleUrls: ['./inicio.page.scss'],
  standalone: false,
})
export class InicioPage implements OnInit {
  isConnected = true;
  connectionType = 'wifi';
  nuevoTitulo = '';
  tareas: TareaOffline[] = [];

  constructor(
    private networkService: NetworkService,
    private offlineSync: OfflineSyncService,
    private toastCtrl: ToastController,
    private ngZone: NgZone
  ) {}

  ngOnInit() {
    // 1. Suscribirse a cambios de red en tiempo real
    this.networkService.connectionStatus$.subscribe((status) => {
      // NgZone asegura que Angular actualice la pantalla inmediatamente al cambiar la red
      this.ngZone.run(() => {
        this.isConnected = status.connected;
        this.connectionType = status.connectionType;
      });
    });

    // 2. Suscribirse a la lista de tareas almacenadas en @ionic/storage
    this.offlineSync.tareas$.subscribe((lista) => {
      this.ngZone.run(() => {
        this.tareas = lista;
      });
    });

    // 3. Mostrar notificación cuando ocurre una sincronización automática
    this.offlineSync.syncEvento$.subscribe((mensaje) => {
      if (mensaje) {
        this.ngZone.run(() => {
          this.mostrarToast(mensaje, 'success');
        });
      }
    });
  }

  async crearTarea() {
    if (!this.nuevoTitulo.trim()) return;

    const seGuardoOnline = await this.offlineSync.guardarTarea(
      this.nuevoTitulo,
      this.isConnected ? 'Guardada en la nube' : 'Guardada localmente (Pendiente de sync)'
    );

    if (seGuardoOnline) {
      await this.mostrarToast('Tarea guardada y sincronizada en línea.', 'success');
    } else {
      // Mensaje exacto solicitado en la rúbrica de AP4
      await this.mostrarToast('Estás sin conexión, tus datos se guardarán localmente.', 'warning');
    }

    this.nuevoTitulo = '';
  }

  async eliminar(id: number) {
    await this.offlineSync.eliminarTarea(id);
  }

  async mostrarToast(message: string, color: string) {
    const toast = await this.toastCtrl.create({
      message,
      duration: 3500,
      color,
      position: 'top',
    });
    await toast.present();
  }
}
