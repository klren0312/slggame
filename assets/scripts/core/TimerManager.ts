/**
 * 计时管理器 - 简化版
 */

interface TimerTask {
    id: string;
    duration: number;
    elapsed: number;
    onComplete: () => void;
    onProgress?: (progress: number) => void;
    isRunning: boolean;
}

class TimerManagerClass {
    private tasks: Map<string, TimerTask> = new Map();

    startTimer(id: string, duration: number, onComplete: () => void, onProgress?: (progress: number) => void): void {
        this.stopTimer(id);
        const task: TimerTask = {
            id,
            duration,
            elapsed: 0,
            onComplete,
            onProgress,
            isRunning: true,
        };
        this.tasks.set(id, task);
    }

    stopTimer(id: string): void {
        this.tasks.delete(id);
    }

    getProgress(id: string): number {
        const task = this.tasks.get(id);
        if (task) {
            return task.elapsed / task.duration;
        }
        return 0;
    }

    update(dt: number): void {
        this.tasks.forEach((task, id) => {
            if (!task.isRunning) return;

            task.elapsed += dt;

            if (task.onProgress) {
                const progress = Math.min(task.elapsed / task.duration, 1);
                task.onProgress(progress);
            }

            if (task.elapsed >= task.duration) {
                task.onComplete();
                this.tasks.delete(id);
            }
        });
    }

    clear(): void {
        this.tasks.clear();
    }
}

export const TimerManager = new TimerManagerClass();
