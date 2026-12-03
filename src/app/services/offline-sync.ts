import { Injectable } from '@angular/core';
import { Storage } from '@ionic/storage-angular';
import { NetworkService } from './network';
import { BehaviorSubject } from 'rxjs';

export interface TareaOffline {
  id: number;
  titulo: string;
  descripcion: string;
  sincronizada: boolean; // false = guardada local offline, true = sincronizada en nube
}

@Injectable({
  providedIn: 'root',
})
export class OfflineSyncService {
  private _storage: Storage | null = null;
  private readonly STORAGE_KEY = 'tareas_offline_queue';

  // Observable con la lista de tareas y eventos de sincronización
  public tareas$ = new BehaviorSubject<TareaOffline[]>([]);
  public syncEvento$ = new BehaviorSubject<string>('');

  constructor(
    private storage: Storage,
    private networkService: NetworkService
  ) {
    this.init();
  }

  // Inicializa la base de datos local @ionic/storage
  async init() {
    const storage = await this.storage.create();
    this._storage = storage;

    // Cargar tareas guardadas previamente en el dispositivo
    const guardadas = (await this._storage.get(this.STORAGE_KEY)) || [
      { id: 1, titulo: 'Diseñar pantallas Semana 2', descripcion: 'Sincronizado en servidor', sincronizada: true },
      { id: 2, titulo: 'Implementar gestos Ionic', descripcion: 'Sincronizado en servidor', sincronizada: true },
    ];
    this.tareas$.next(guardadas);

    // Escuchar cuando vuelva la conexión para sincronizar automáticamente
    this.networkService.connectionStatus$.subscribe(async (status) => {
      if (status.connected) {
        await this.sincronizarPendientes();
      }
    });
  }

  // Guarda una tarea (en la nube si hay red, o en @ionic/storage si está offline)
  async guardarTarea(titulo: string, descripcion: string): Promise<boolean> {
    const status = await this.networkService.getStatus();
    const listaActual = this.tareas$.value;

    const nuevaTarea: TareaOffline = {
      id: Date.now(),
      titulo,
      descripcion,
      sincronizada: status.connected, // true si hay internet, false si está offline
    };

    const nuevaLista = [nuevaTarea, ...listaActual];
    this.tareas$.next(nuevaLista);
    await this._storage?.set(this.STORAGE_KEY, nuevaLista);

    return status.connected;
  }

  // Sincroniza automáticamente todas las tareas pendientes al recuperar conexión
  async sincronizarPendientes() {
    const listaActual = this.tareas$.value;
    const pendientes = listaActual.filter((t) => !t.sincronizada);

    if (pendientes.length > 0) {
      // Simular envío al servidor y marcar como sincronizadas
      const listaActualizada = listaActual.map((t) => ({
        ...t,
        sincronizada: true,
        descripcion: t.descripcion.replace(' (Pendiente de sync)', '') + ' ✓ Sincronizada',
      }));

      this.tareas$.next(listaActualizada);
      await this._storage?.set(this.STORAGE_KEY, listaActualizada);
      this.syncEvento$.next(`Se sincronizaron ${pendientes.length} tarea(s) con el servidor.`);
    }
  }

  async eliminarTarea(id: number) {
    const filtradas = this.tareas$.value.filter((t) => t.id !== id);
    this.tareas$.next(filtradas);
    await this._storage?.set(this.STORAGE_KEY, filtradas);
  }
}
