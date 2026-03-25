/**
 * 事件管理器 - 简化版
 */

// 游戏事件类型
export enum GameEvent {
    RESOURCE_CHANGED = 'resource_changed',
    BUILDING_START = 'building_start',
    BUILDING_COMPLETE = 'building_complete',
    BUILDING_PROGRESS = 'building_progress',
    SOLDIER_TRAIN_START = 'soldier_train_start',
    SOLDIER_TRAIN_COMPLETE = 'soldier_train_complete',
    SOLDIER_TRAIN_PROGRESS = 'soldier_train_progress',
    BATTLE_START = 'battle_start',
    BATTLE_END = 'battle_end',
    MARCH_PROGRESS = 'march_progress',
    SHOW_TOAST = 'show_toast',
    UPDATE_UI = 'update_ui',
}

type EventCallback = (data: any) => void;

class EventManagerClass {
    private listeners: Map<string, EventCallback[]> = new Map();

    on(event: string, callback: EventCallback): void {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event)!.push(callback);
    }

    off(event: string, callback: EventCallback): void {
        const callbacks = this.listeners.get(event);
        if (callbacks) {
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    emit(event: string, data?: any): void {
        const callbacks = this.listeners.get(event);
        if (callbacks) {
            callbacks.forEach(callback => callback(data));
        }
    }

    clear(): void {
        this.listeners.clear();
    }
}

export const EventManager = new EventManagerClass();
