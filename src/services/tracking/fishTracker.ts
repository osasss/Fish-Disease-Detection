import type { BoundingBox, FishDetection, RiskLevel, SpeciesCountItem } from '../../types';

/**
 * ByteTrack-inspired Multi-Object Fish Tracker
 * Prevents double-counting the same fish across consecutive video or live camera frames
 * using two-stage association (high-confidence IoU + centroid proximity) and occlusion age buffering.
 */

export interface TrackState {
  trackId: number;
  bbox: BoundingBox;
  speciesVotes: Record<string, number>;
  scientificName: string;
  maxConfidence: number;
  healthStatus: FishDetection['healthStatus'];
  suspectedDisease: string;
  symptoms: Set<string>;
  maxRiskLevel: RiskLevel;
  maxDiseaseConfidence: number;
  firstSeenSec: number;
  lastSeenSec: number;
  framesSeen: number;
  missedFrames: number;
}

const RISK_ORDER: Record<RiskLevel, number> = {
  Düşük: 1,
  Orta: 2,
  Yüksek: 3,
  Kritik: 4,
};

function computeIoU(a: BoundingBox, b: BoundingBox): number {
  const interYMin = Math.max(a.ymin, b.ymin);
  const interXMin = Math.max(a.xmin, b.xmin);
  const interYMax = Math.min(a.ymax, b.ymax);
  const interXMax = Math.min(a.xmax, b.xmax);

  const interH = Math.max(0, interYMax - interYMin);
  const interW = Math.max(0, interXMax - interXMin);
  const interArea = interH * interW;
  if (interArea <= 0) return 0;

  const areaA = Math.max(1, (a.ymax - a.ymin) * (a.xmax - a.xmin));
  const areaB = Math.max(1, (b.ymax - b.ymin) * (b.xmax - b.xmin));
  return interArea / (areaA + areaB - interArea);
}

function computeCentroidDistance(a: BoundingBox, b: BoundingBox): number {
  const acx = (a.xmin + a.xmax) / 2;
  const acy = (a.ymin + a.ymax) / 2;
  const bcx = (b.xmin + b.xmax) / 2;
  const bcy = (b.ymin + b.ymax) / 2;
  return Math.hypot(acx - bcx, acy - bcy); // in 0..1414 space
}

export class FishMultiObjectTracker {
  private nextTrackId = 1;
  private tracks: Map<number, TrackState> = new Map();
  private iouThreshold: number;
  private maxTrackAge: number;
  private confidenceThreshold: number;

  constructor(options?: { iouThreshold?: number; maxTrackAge?: number; confidenceThreshold?: number }) {
    this.iouThreshold = options?.iouThreshold ?? 0.22;
    this.maxTrackAge = options?.maxTrackAge ?? 4;
    this.confidenceThreshold = (options?.confidenceThreshold ?? 0.4) * 100;
  }

  public reset() {
    this.nextTrackId = 1;
    this.tracks.clear();
  }

  public update(detections: FishDetection[], frameTimeSec: number): FishDetection[] {
    const validDets = detections.filter((d) => d.confidence >= this.confidenceThreshold);
    const activeTrackIds = Array.from(this.tracks.values())
      .filter((t) => t.missedFrames <= this.maxTrackAge)
      .map((t) => t.trackId);

    // ByteTrack-inspired two-stage matching: high-confidence first, then remaining
    const highDets = validDets.filter((d) => d.confidence >= 60);
    const lowDets = validDets.filter((d) => d.confidence < 60);

    const matchedTracks = new Set<number>();
    const assignedResults: FishDetection[] = [];

    const matchBatch = (batch: FishDetection[], allowCentroidFallback: boolean) => {
      for (const det of batch) {
        let bestTrackId: number | null = null;
        let bestScore = -1;

        for (const tid of activeTrackIds) {
          if (matchedTracks.has(tid)) continue;
          const track = this.tracks.get(tid);
          if (!track) continue;

          const iou = computeIoU(track.bbox, det.bbox);
          const dist = computeCentroidDistance(track.bbox, det.bbox);
          const dominantSpecies = this.getDominantSpecies(track);
          const speciesBonus = dominantSpecies.toLowerCase() === det.species.toLowerCase() ? 0.12 : 0;

          if (iou >= this.iouThreshold) {
            const score = iou + speciesBonus;
            if (score > bestScore) {
              bestScore = score;
              bestTrackId = tid;
            }
          } else if (allowCentroidFallback && dist < 210) {
            // Fish move smoothly across frames; centroid proximity prevents false re-counts when frame interval is 2-4s
            const proxScore = (1 - dist / 210) * 0.45 + speciesBonus;
            if (proxScore > bestScore && proxScore > 0.25) {
              bestScore = proxScore;
              bestTrackId = tid;
            }
          }
        }

        if (bestTrackId !== null) {
          matchedTracks.add(bestTrackId);
          const track = this.tracks.get(bestTrackId)!;
          track.bbox = det.bbox;
          track.speciesVotes[det.species] = (track.speciesVotes[det.species] ?? 0) + 1;
          track.maxConfidence = Math.max(track.maxConfidence, det.confidence);
          track.lastSeenSec = frameTimeSec;
          track.framesSeen += 1;
          track.missedFrames = 0;

          if (det.healthStatus === 'Hastalık Şüphesi') {
            track.healthStatus = 'Hastalık Şüphesi';
            if (det.suspectedDisease && det.suspectedDisease !== 'Yok') {
              track.suspectedDisease = det.suspectedDisease;
            }
            det.symptoms.forEach((s) => track.symptoms.add(s));
            if (RISK_ORDER[det.riskLevel] > RISK_ORDER[track.maxRiskLevel]) {
              track.maxRiskLevel = det.riskLevel;
            }
            track.maxDiseaseConfidence = Math.max(track.maxDiseaseConfidence, det.diseaseConfidence);
          }

          assignedResults.push({
            ...det,
            trackId: bestTrackId,
            frameTimeSec,
          });
        } else {
          const newId = this.nextTrackId++;
          this.tracks.set(newId, {
            trackId: newId,
            bbox: det.bbox,
            speciesVotes: { [det.species]: 1 },
            scientificName: det.scientificName,
            maxConfidence: det.confidence,
            healthStatus: det.healthStatus,
            suspectedDisease: det.suspectedDisease,
            symptoms: new Set(det.symptoms),
            maxRiskLevel: det.riskLevel,
            maxDiseaseConfidence: det.diseaseConfidence,
            firstSeenSec: frameTimeSec,
            lastSeenSec: frameTimeSec,
            framesSeen: 1,
            missedFrames: 0,
          });
          matchedTracks.add(newId);
          assignedResults.push({
            ...det,
            trackId: newId,
            frameTimeSec,
          });
        }
      }
    };

    matchBatch(highDets, true);
    matchBatch(lowDets, false);

    // Age unmatched tracks
    for (const tid of activeTrackIds) {
      if (!matchedTracks.has(tid)) {
        const t = this.tracks.get(tid);
        if (t) t.missedFrames += 1;
      }
    }

    return assignedResults;
  }

  public getDominantSpecies(track: TrackState): string {
    let top = 'Tanımlanamayan Balık';
    let bestCount = -1;
    for (const [sp, count] of Object.entries(track.speciesVotes)) {
      if (count > bestCount) {
        bestCount = count;
        top = sp;
      }
    }
    return top;
  }

  public getAllUniqueTracks(): TrackState[] {
    return Array.from(this.tracks.values());
  }

  public getUniqueCount(): number {
    return this.tracks.size;
  }

  public getSpeciesBreakdown(): SpeciesCountItem[] {
    const map = new Map<
      string,
      { scientificName: string; count: number; confSum: number; suspectedCount: number }
    >();

    for (const track of this.tracks.values()) {
      const species = this.getDominantSpecies(track);
      const entry = map.get(species) ?? {
        scientificName: track.scientificName,
        count: 0,
        confSum: 0,
        suspectedCount: 0,
      };
      entry.count += 1;
      entry.confSum += track.maxConfidence;
      if (track.healthStatus === 'Hastalık Şüphesi') {
        entry.suspectedCount += 1;
      }
      map.set(species, entry);
    }

    return Array.from(map.entries())
      .map(([species, v]) => ({
        species,
        scientificName: v.scientificName,
        count: v.count,
        avgConfidence: Math.round(v.confSum / Math.max(1, v.count)),
        suspectedCount: v.suspectedCount,
      }))
      .sort((a, b) => b.count - a.count);
  }
}
