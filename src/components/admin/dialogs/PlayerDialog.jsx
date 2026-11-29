"use client";

import { uploadFileWithProgress } from "@/lib/uploadWithProgress";
import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  FeaturedToggle,
  PlayerOfTheWeekToggle,
} from "@/components/FeatureToggle";
import { createPlayer, updatePlayer } from "@/actions/adminActions";
import { countries } from "@/data/countries&code";
import { footballLeagues } from "@/data/footballLeagues";
import { MultiSelect } from "@/components/ui/MultiSelect";
import { PhoneField } from "@/components/ui/PhoneField";
import { Trash2 } from "lucide-react";
import { deleteFirebaseStorageFile } from "@/lib/firebaseStorageCleanup";
const FOOTBALLBANK_AGENT = "FootballBank International";

const normalizeLeagues = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    return value.split(",").map((league) => league.trim()).filter(Boolean);
  }
  return [];
};

const getClubHistory = (player) => {
  const clubHistory = Array.isArray(player?.clubHistory)
    ? player.clubHistory.map((club) => ({ ...club }))
    : [];
  let currentClubIndex = clubHistory.findIndex((club) => club.isCurrent);

  if (currentClubIndex < 0 && player?.currentClub) {
    currentClubIndex = clubHistory.findIndex(
      (club) => club.clubName?.trim().toLowerCase() === player.currentClub.trim().toLowerCase(),
    );
  }

  if (currentClubIndex < 0) {
    clubHistory.unshift({
      clubName: player?.currentClub || "",
      startDate: "",
      endDate: "",
      position: "",
      isCurrent: true,
    });
    currentClubIndex = 0;
  }

  return clubHistory.map((club, index) => ({
    ...club,
    isCurrent: index === currentClubIndex,
  }));
};

/**
 * PlayerDialog component for adding or editing a football player.
 */
export function PlayerDialog({ open, onOpenChange, player, onSave }) {
  const { toast } = useToast();
  const [uploadProgress, setUploadProgress] = useState({});
  const [pendingStorageDeletes, setPendingStorageDeletes] = useState([]);
  const uploading = Object.values(uploadProgress).some((p) => p < 100);
  const handleUploadFailure = (key, error) => {
    setUploadProgress((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    toast({
      title: "Upload failed",
      description: error?.message || "The file could not be scanned and saved. Please try again.",
      variant: "destructive",
    });
  };

  const [formData, setFormData] = useState({
    ...player,
    firstName: player?.firstName || "",
    lastName: player?.lastName || "",
    dob: player?.dob || "",
    country: player?.country || "",
    countryCode: player?.countryCode || "",
    agent: player?.agent || "",
    currentClub: player?.currentClub || "",
    position: player?.position || "",
    height: player?.height || "",
    weight: player?.weight || "",
    foot: player?.foot || "",
    email: player?.email || "",
    phone: player?.phone || "",
    phoneCountryCode: player?.phoneCountryCode || "US",
    cvUrl: player?.cvUrl || "",
    headshotUrl: player?.headshotUrl || "",
    // Legacy multi-photo gallery state retained for existing player records.
    imageUrl: Array.isArray(player?.imageUrl)
      ? player.imageUrl
      : player?.imageUrl
        ? [player.imageUrl]
        : [],
    description: player?.description || "",
    videoPrimary: player?.videoPrimary || "",
    videoAdditional: player?.videoAdditional || [],
    featured: player?.featured || false,
    playerOfTheWeek: player?.playerOfTheWeek || false,
    contractStatus: player?.contractStatus || "",
    availableFrom: player?.availableFrom || "",
    preferredLeagues: normalizeLeagues(player?.preferredLeagues),
    stats: player?.stats || {
      career: { Appearances: "", Goals: "", Assists: "", Trophies: "" },
      season: { Appearances: "", Goals: "", Assists: "", Minutes: "" },
      international: { Caps: "", Goals: "", Tournaments: "" },
    },
    clubHistory: getClubHistory(player),
  });

  useEffect(() => {
    setPendingStorageDeletes([]);
    setFormData({
      ...player,
      ...formDataDefaults(player),
    });
  }, [player, open]);

  const formDataDefaults = (player = {}) => ({
    firstName: player?.firstName || "",
    lastName: player?.lastName || "",
    dob: player?.dob || "",
    country: player?.country || "",
    countryCode: player?.countryCode || "",
    agent: player?.agent || "",
    currentClub: player?.currentClub || "",
    position: player?.position || "",
    height: player?.height || "",
    weight: player?.weight || "",
    foot: player?.foot || "",
    email: player?.email || "",
    phone: player?.phone || "",
    phoneCountryCode: player?.phoneCountryCode || "US",
    cvUrl: player?.cvUrl || "",
    headshotUrl: player?.headshotUrl || "",
    // Legacy multi-photo gallery state retained for existing player records.
    imageUrl: Array.isArray(player?.imageUrl)
      ? player.imageUrl
      : player?.imageUrl
        ? [player.imageUrl]
        : [],
    description: player?.description || "",
    videoPrimary: player?.videoPrimary || "",
    videoAdditional: player?.videoAdditional || [],
    featured: player?.featured || false,
    playerOfTheWeek: player?.playerOfTheWeek || false,
    contractStatus: player?.contractStatus || "",
    availableFrom: player?.availableFrom || "",
    preferredLeagues: normalizeLeagues(player?.preferredLeagues),
    stats: player?.stats || {
      career: { Appearances: "", Goals: "", Assists: "", Trophies: "" },
      season: { Appearances: "", Goals: "", Assists: "", Minutes: "" },
      international: { Caps: "", Goals: "", Tournaments: "" },
    },
    clubHistory: getClubHistory(player),
  });

  const updateClubHistory = (index, field, value) => {
    const updated = [...formData.clubHistory];
    updated[index][field] = value;
    setFormData({
      ...formData,
      ...(updated[index]?.isCurrent && field === "clubName"
        ? { currentClub: value }
        : {}),
      clubHistory: updated,
    });
  };

  const updateAgentAffiliation = (isFootballBankAgent) => {
    setFormData((previous) => ({
      ...previous,
      agent: isFootballBankAgent
        ? FOOTBALLBANK_AGENT
        : previous.agent === FOOTBALLBANK_AGENT
          ? ""
          : previous.agent,
    }));
  };

  const handleSave = async () => {
    if (
      !formData.firstName ||
      !formData.lastName ||
      !formData.position ||
      !formData.email
    ) {
      toast({
        title: "Error",
        description: "Please fill in all required fields including email",
        variant: "destructive",
      });
      return;
    }
    try {
      const playerData = {
        ...formData,
        currentClub:
          formData.clubHistory.find((club) => club.isCurrent)?.clubName ??
          formData.currentClub,
      };
      const result = player?.id
        ? await updatePlayer(player.id, playerData)
        : await createPlayer(playerData);
      if (!result?.id) throw new Error("Failed to save player");
      const deletionResults = await Promise.allSettled(
        [...new Set(pendingStorageDeletes)].map(deleteFirebaseStorageFile),
      );
      const failedDeletes = deletionResults.filter(
        (deletion) => deletion.status === "rejected",
      ).length;
      const savedId = player?.id || result?.id;
      onSave({ ...playerData, id: savedId });
      onOpenChange(false);
      toast({
        title: failedDeletes ? "Player saved with a warning" : "Success",
        description: failedDeletes
          ? `Player saved, but ${failedDeletes} media file(s) could not be deleted from storage.`
          : "Player saved successfully",
        variant: failedDeletes ? "destructive" : "default",
      });
    } catch (err) {
      toast({
        title: "Error",
        description: err?.message || "Failed to save player",
        variant: "destructive",
      });
    }
  };

  const handleImageUpload = (files) => {
    const toUpload = Array.from(files)
      .slice(0, 3)
      .filter((file) => {
        const ok =
          (file.type === "image/jpeg" || file.type === "image/png") &&
          file.size <= 2 * 1024 * 1024;
        if (!ok)
          toast({
            title: "Invalid file",
            description: "Only JPG/PNG ≤2MB",
            variant: "destructive",
          });
        return ok;
      });
    toUpload.forEach((file, i) => {
      const path = `players/${formData.email || Date.now()}/images/${file.name}`;
      uploadFileWithProgress(path, file, (p) =>
        setUploadProgress((prev) => ({ ...prev, [`img-${i}`]: p }))
      ).then((url) => {
        setFormData((prev) => ({
          ...prev,
          imageUrl: [
            ...prev.imageUrl.slice(0, i),
            url,
            ...prev.imageUrl.slice(i + 1),
          ],
        }));
      }).catch((error) => handleUploadFailure(`img-${i}`, error));
    });
  };

  const handleHeadshotUpload = (file) => {
    if (!file) return;
    const path = `players/${formData.email || Date.now()}/headshot/${file.name}`;
    uploadFileWithProgress(path, file, (p) =>
      setUploadProgress((prev) => ({ ...prev, headshot: p }))
    ).then((url) => setFormData((prev) => ({ ...prev, headshotUrl: url })))
      .catch((error) => handleUploadFailure("headshot", error));
  };

  const handleVideoPrimaryUpload = (file) => {
    const path = `players/${formData.email || Date.now()}/videoPrimary/${file.name}`;
    uploadFileWithProgress(path, file, (p) =>
      setUploadProgress((prev) => ({ ...prev, videoPrimary: p }))
    ).then((url) => setFormData((prev) => ({ ...prev, videoPrimary: url })))
      .catch((error) => handleUploadFailure("videoPrimary", error));
  };

  const handleVideoAdditionalUpload = (files) => {
    Array.from(files)
      .slice(0, 3)
      .forEach((file, i) => {
        const path = `players/${formData.email || Date.now()}/videoAdditional/${file.name}`;
        uploadFileWithProgress(path, file, (p) =>
          setUploadProgress((prev) => ({ ...prev, [`vidadd-${i}`]: p }))
        ).then((url) =>
          setFormData((prev) => ({
            ...prev,
            videoAdditional: [
              ...prev.videoAdditional.slice(0, i),
              url,
              ...prev.videoAdditional.slice(i + 1),
            ],
          }))
        ).catch((error) => handleUploadFailure(`vidadd-${i}`, error));
      });
  };

  const handleMediaRemove = (url) => {
    setPendingStorageDeletes((previous) =>
      previous.includes(url) ? previous : [...previous, url],
    );
    setFormData((previous) => ({
      ...previous,
      headshotUrl: previous.headshotUrl === url ? "" : previous.headshotUrl,
      imageUrl: (Array.isArray(previous.imageUrl) ? previous.imageUrl : []).filter(
        (image) => image !== url,
      ),
      videoPrimary: previous.videoPrimary === url ? "" : previous.videoPrimary,
      videoAdditional: (previous.videoAdditional || []).filter(
        (video) => video !== url,
      ),
    }));
  };

  const currentImages = [
    ...new Set(
      [
        formData.headshotUrl,
        ...(Array.isArray(formData.imageUrl) ? formData.imageUrl : []),
      ].filter(Boolean),
    ),
  ];
  const currentVideos = [
    ...new Set(
      [
        formData.videoPrimary,
        ...(Array.isArray(formData.videoAdditional)
          ? formData.videoAdditional
          : []),
      ].filter(Boolean),
    ),
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{player ? "Edit Player" : "Add Player"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <InputField
            label="First Name *"
            value={formData.firstName}
            onChange={(val) => setFormData({ ...formData, firstName: val })}
          />
          <InputField
            label="Last Name *"
            value={formData.lastName}
            onChange={(val) => setFormData({ ...formData, lastName: val })}
          />
          <InputField
            label="Date of Birth"
            type="date"
            value={formData.dob}
            onChange={(val) => setFormData({ ...formData, dob: val })}
          />
          {/* country select */}
          <div>
            <Label>Country *</Label>
            <Select
              value={formData.countryCode}
              onValueChange={(code) => {
                const country =
                  countries.find((c) => c.code === code)?.name || "";
                setFormData({ ...formData, countryCode: code, country });
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select country" />
              </SelectTrigger>
              <SelectContent>
                {countries.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Position *</Label>
            <Select
              value={formData.position}
              onValueChange={(val) =>
                setFormData({ ...formData, position: val })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select position" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Goalkeeper">Goalkeeper</SelectItem>
                <SelectItem value="Defender">Defender</SelectItem>
                <SelectItem value="Midfielder">Midfielder</SelectItem>
                <SelectItem value="Forward">Forward</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex justify-around col-span-1">
            <FeaturedToggle
              value={formData.featured}
              onChange={(val) =>
                setFormData((prev) => ({ ...prev, featured: val }))
              }
            />
            <PlayerOfTheWeekToggle
              value={formData.playerOfTheWeek}
              onChange={(val) =>
                setFormData((prev) => ({ ...prev, playerOfTheWeek: val }))
              }
            />
          </div>
          <InputField
            label="Height (cm)"
            type="number"
            value={formData.height}
            onChange={(val) => setFormData({ ...formData, height: val })}
          />
          <InputField
            label="Weight (kg)"
            type="number"
            value={formData.weight}
            onChange={(val) => setFormData({ ...formData, weight: val })}
          />
          <div>
            <Label>Preferred Foot</Label>
            <Select
              value={formData.foot}
              onValueChange={(val) => setFormData({ ...formData, foot: val })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select foot" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Left">Left</SelectItem>
                <SelectItem value="Right">Right</SelectItem>
                <SelectItem value="Both">Both</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <InputField
            label="Email"
            type="email"
            value={formData.email}
            onChange={(val) => setFormData({ ...formData, email: val })}
          />
          <PhoneField
            countryCode={formData.phoneCountryCode}
            phone={formData.phone}
            onCountryCodeChange={(value) => setFormData({ ...formData, phoneCountryCode: value })}
            onPhoneChange={(value) => setFormData({ ...formData, phone: value })}
          />
          <fieldset className="md:col-span-2">
            <legend className="text-sm font-medium">
              Is FootballBank International your agent?
            </legend>
            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="admin-player-agent-affiliation"
                  checked={formData.agent === FOOTBALLBANK_AGENT}
                  onChange={() => updateAgentAffiliation(true)}
                  className="accent-primary-action"
                />
                Yes
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="admin-player-agent-affiliation"
                  checked={formData.agent !== FOOTBALLBANK_AGENT}
                  onChange={() => updateAgentAffiliation(false)}
                  className="accent-primary-action"
                />
                No
              </label>
            </div>
          </fieldset>
          <InputField
            label="Representing agent or agency (optional)"
            value={formData.agent}
            onChange={(value) => setFormData({ ...formData, agent: value })}
            disabled={formData.agent === FOOTBALLBANK_AGENT}
            maxLength={160}
          />
          <div>
            <Label>Contract Status</Label>
            <Select
              value={formData.contractStatus}
              onValueChange={(value) => setFormData({ ...formData, contractStatus: value, availableFrom: value === "Unavailable" ? formData.availableFrom : "" })}
            >
              <SelectTrigger><SelectValue placeholder="Select contract status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Available">Available</SelectItem>
                <SelectItem value="Unavailable">Unavailable</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {formData.contractStatus === "Unavailable" && (
            <InputField
              label="Available From"
              type="month"
              value={formData.availableFrom}
              onChange={(val) => setFormData({ ...formData, availableFrom: val })}
            />
          )}
          <MultiSelect
            label="Preferred Leagues"
            placeholder="Select preferred leagues"
            options={footballLeagues}
            value={normalizeLeagues(formData.preferredLeagues)}
            onChange={(preferredLeagues) => setFormData({ ...formData, preferredLeagues })}
          />
        </div>

        {/* Stats */}
        <div className="mt-6">
          <Label className="font-semibold mb-2">Player Stats</Label>
          {Object.entries(formData.stats).map(([group, statSet]) => (
            <div
              key={group}
              className="mb-4 grid grid-cols-2 md:grid-cols-4 gap-4"
            >
              <span className="col-span-full font-medium capitalize">
                {group}
              </span>
              {Object.entries(statSet).map(([stat, value]) => (
                <InputField
                  key={stat}
                  label={stat}
                  type="number"
                  value={value}
                  onChange={(val) =>
                    setFormData((prev) => ({
                      ...prev,
                      stats: {
                        ...prev.stats,
                        [group]: { ...prev.stats[group], [stat]: val },
                      },
                    }))
                  }
                />
              ))}
            </div>
          ))}
        </div>

        {/* Club History */}
        <div className="mt-6">
          <Label className="font-semibold mb-2">Club History</Label>
          {formData.clubHistory.map((club, i) => (
            club.isCurrent && formData.contractStatus !== "Unavailable" ? null : (
            <div key={i} className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-2">
              <InputField
                label={club.isCurrent ? "Current Club" : "Club Name"}
                value={club.clubName}
                onChange={(val) => updateClubHistory(i, "clubName", val)}
              />
              <InputField
                label="Start month"
                type="month"
                value={club.startDate}
                onChange={(val) => updateClubHistory(i, "startDate", val)}
              />
              <InputField
                label="End month"
                type="month"
                value={club.endDate}
                onChange={(val) => updateClubHistory(i, "endDate", val)}
              />
              <div>
                <Label>Position</Label>
                <Select
                  value={club.position}
                  onValueChange={(val) => updateClubHistory(i, "position", val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select position" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Goalkeeper">Goalkeeper</SelectItem>
                    <SelectItem value="Defender">Defender</SelectItem>
                    <SelectItem value="Midfielder">Midfielder</SelectItem>
                    <SelectItem value="Forward">Forward</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            )
          ))}
          <Button
            variant="outline"
            type="button"
            onClick={() =>
              setFormData((prev) => ({
                ...prev,
                clubHistory: [
                  ...prev.clubHistory,
                  { clubName: "", startDate: "", endDate: "", position: "", isCurrent: false },
                ],
              }))
            }
          >
            + Add Club
          </Button>
          {/* Player Bio or Description */}
          <div className="md:col-span-2 mt-6">
            <Label htmlFor="description">Player Bio</Label>
            <Textarea
              id="description"
              rows={3}
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
            />
          </div>
        </div>

        {/* Upload Sections */}
        <div className="mt-6 space-y-4 md:mt-8">
          {(currentImages.length > 0 || currentVideos.length > 0) && (
            <div className="space-y-3">
              <Label>Current media</Label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {currentImages.map((image) => (
                  <div
                    key={image}
                    className="relative aspect-video overflow-hidden border border-divider bg-primary-surface"
                  >
                    <img
                      src={image}
                      alt="Player media"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleMediaRemove(image)}
                      aria-label="Delete player image"
                      title="Delete image"
                      className="absolute top-2 right-2 inline-flex size-9 items-center justify-center bg-white/95 text-accent-red shadow hover:bg-white"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
                {currentVideos.map((video) => (
                  <div
                    key={video}
                    className="relative overflow-hidden border border-divider bg-primary-surface"
                  >
                    <video
                      src={video}
                      controls
                      preload="metadata"
                      className="aspect-video w-full bg-black"
                    />
                    <button
                      type="button"
                      onClick={() => handleMediaRemove(video)}
                      aria-label="Delete player video"
                      title="Delete video"
                      className="absolute top-2 right-2 inline-flex size-9 items-center justify-center bg-white/95 text-accent-red shadow hover:bg-white"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Label>Upload Player Headshot</Label>
          <Input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => handleHeadshotUpload(e.target.files?.[0])}
          />
          {uploadProgress.headshot != null && (
            <ProgressBar progress={uploadProgress.headshot} />
          )}

          {/* Legacy admin multi-photo gallery upload retained for existing records. */}
          {/*
          <Label>Upload Images (max 3)</Label>
          <Input
            type="file"
            accept="image/jpeg,image/png"
            multiple
            onChange={(e) => handleImageUpload(e.target.files)}
          />
          {[0, 1, 2].map(
            (i) =>
              uploadProgress[`img-${i}`] != null && (
                <ProgressBar
                  key={`img-${i}`}
                  progress={uploadProgress[`img-${i}`]}
                />
              )
          )}
              */}

          <Label>Upload Primary Video *</Label>
          <Input
            type="file"
            accept="video/*"
            onChange={(e) =>
              e.target.files?.[0] && handleVideoPrimaryUpload(e.target.files[0])
            }
          />
          {uploadProgress.videoPrimary != null && (
            <ProgressBar progress={uploadProgress.videoPrimary} />
          )}

          <Label>Upload Additional Videos (max 3)</Label>
          <Input
            type="file"
            accept="video/*"
            multiple
            onChange={(e) => handleVideoAdditionalUpload(e.target.files)}
          />
          {[0, 1, 2].map(
            (i) =>
              uploadProgress[`vidadd-${i}`] != null && (
                <ProgressBar
                  key={`vidadd-${i}`}
                  progress={uploadProgress[`vidadd-${i}`]}
                />
              )
          )}

        </div>

        <div className="flex justify-end gap-2 mt-8">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={uploading}
            title={
              uploading ? "Please wait for all files to finish uploading" : ""
            }
          >
            {uploading
              ? "Uploading..."
              : player
                ? "Update Player"
                : "Add Player"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// InputField helper
function InputField({ label, value, onChange, type = "text", maxLength, disabled = false }) {
  return (
    <div>
      <Label>{label}</Label>
      <Input
        type={type}
        value={value}
        maxLength={maxLength}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

// Simple progress bar
function ProgressBar({ progress }) {
  return (
    <div className="w-full bg-gray-200 rounded h-2 mt-1">
      <div
        className="bg-primary-action h-2 rounded transition-all"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
