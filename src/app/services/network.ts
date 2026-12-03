import { Injectable } from '@angular/core';
import { Network, ConnectionStatus } from '@capacitor/network';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class NetworkService {
  // BehaviorSubject que emite el estado actual de red a toda la app en tiempo real
  public connectionStatus$ = new BehaviorSubject<ConnectionStatus>({
    connected: true,
    connectionType: 'wifi',
  });

  constructor() {
    this.initNetworkListener();
  }

  // Inicializa la lectura del estado y escucha cambios de conectividad
  private async initNetworkListener() {
    const status = await Network.getStatus();
    this.connectionStatus$.next(status);

    // Listener nativo que detecta cuando se pierde o recupera el WiFi/Datos
    Network.addListener('networkStatusChange', (newStatus: ConnectionStatus) => {
      console.log('Cambio de red detectado:', newStatus);
      this.connectionStatus$.next(newStatus);
    });
  }

  // Método puntual para consultar estado actual
  async getStatus(): Promise<ConnectionStatus> {
    const status = await Network.getStatus();
    this.connectionStatus$.next(status);
    return status;
  }
}
