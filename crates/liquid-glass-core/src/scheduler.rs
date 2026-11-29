//! Dirty state tracking and on-demand frame scheduler.
//!
//! Enforces zero GPU wakeups and zero CPU spinning when the glass surfaces
//! are static, waking automatically on pointer events, wave propagation,
//! viewport resizes, and backdrop modifications.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DirtyFlag {
    None = 0,
    Geometry = 1 << 0,
    Material = 1 << 1,
    Pointer = 1 << 2,
    WaveSimulation = 1 << 3,
    Backdrop = 1 << 4,
    All = 0x1F,
}

#[derive(Debug, Clone)]
pub struct FrameScheduler {
    dirty_mask: u32,
    last_active_time: f64,
    idle_sleep_delay: f64,
    is_sleeping: bool,
}

impl Default for FrameScheduler {
    fn default() -> Self {
        Self {
            dirty_mask: DirtyFlag::All as u32,
            last_active_time: 0.0,
            idle_sleep_delay: 0.5, // Sleep after 500ms of inactivity
            is_sleeping: false,
        }
    }
}

impl FrameScheduler {
    pub fn new() -> Self {
        Self::default()
    }

    #[inline]
    pub fn mark_dirty(&mut self, flag: DirtyFlag, current_time: f64) {
        self.dirty_mask |= flag as u32;
        self.last_active_time = current_time;
        self.is_sleeping = false;
    }

    #[inline]
    pub fn is_dirty(&self) -> bool {
        self.dirty_mask != 0
    }

    #[inline]
    pub fn should_render(&mut self, current_time: f64) -> bool {
        if self.dirty_mask != 0 {
            return true;
        }

        // Check if transition to sleep
        if !self.is_sleeping && (current_time - self.last_active_time) > self.idle_sleep_delay {
            self.is_sleeping = true;
        }

        !self.is_sleeping
    }

    #[inline]
    pub fn clear_flags(&mut self) {
        self.dirty_mask = 0;
    }
}
