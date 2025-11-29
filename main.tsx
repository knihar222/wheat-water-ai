import React, { useState } from "react";
import {
  appStyle,
  Button,
  Input,
  Card,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui-kit";
import {
  Droplets,
  Thermometer,
  Cloud,
  AlertCircle,
  CheckCircle,
  Info,
  Sprout,
} from "lucide-react";

interface SensorData {
  soilMoisture: number;
  airTemperature: number;
  rainfall: number;
  recentIrrigation: number;
}

interface FieldSetup {
  soilType: "sand" | "loam" | "clay";
  irrigationMethod: "flood" | "furrow" | "sprinkler" | "drip";
  fieldArea: number;
}

type CropStage = "germination" | "vegetative" | "flowering" | "ripening";

interface StageConfig {
  name: string;
  madPercent: number;
  description: string;
}

interface Decision {
  status: "canceled" | "urgent" | "optimal";
  message: string;
  waterDeficit?: number;
  waterSaved?: number;
  effectiveMoisture?: string;
  trigger?: string;
  savingsPercent?: string;
  eTo?: string;
}

const Index = () => {
  const [sensorData, setSensorData] = useState<SensorData>({
    soilMoisture: 18,
    airTemperature: 32,
    rainfall: 0,
    recentIrrigation: 0,
  });

  const [fieldSetup, setFieldSetup] = useState<FieldSetup>({
    soilType: "loam",
    irrigationMethod: "furrow",
    fieldArea: 1,
  });

  const [cropStage, setCropStage] = useState<CropStage>("vegetative");
  const [decision, setDecision] = useState<Decision | null>(null);

  const SOIL_PARAMS = {
    sand: { fieldCapacity: 20, wiltingPoint: 8 },
    loam: { fieldCapacity: 30, wiltingPoint: 12 },
    clay: { fieldCapacity: 40, wiltingPoint: 20 },
  };

  const IRRIGATION_EFFICIENCY = {
    flood: 0.6,
    furrow: 0.7,
    sprinkler: 0.8,
    drip: 0.9,
  };

  const FIELD_CAPACITY = SOIL_PARAMS[fieldSetup.soilType].fieldCapacity;
  const TRADITIONAL_WATERING = 60;
  const LITERS_PER_MM_PER_HA = 10000;

  const STAGE_CONFIGS: Record<CropStage, StageConfig> = {
    germination: {
      name: "Germination/Emergence",
      madPercent: 25,
      description: "Critical stage - keep soil consistently moist",
    },
    vegetative: {
      name: "Tillering",
      madPercent: 45,
      description: "Standard water management",
    },
    flowering: {
      name: "Booting/Heading",
      madPercent: 35,
      description: "High water demand - reduced stress tolerance",
    },
    ripening: {
      name: "Grain Fill/Maturity",
      madPercent: 65,
      description: "Reduce watering to allow grain drying",
    },
  };

  const getCurrentStageConfig = () => STAGE_CONFIGS[cropStage];

  const getRefillThreshold = () => {
    const config = getCurrentStageConfig();
    const totalAvailableWater = FIELD_CAPACITY;
    const baseThreshold = totalAvailableWater * (1 - config.madPercent / 100);
    const tempAdjustment = 1 + (sensorData.airTemperature - 25) / 50;
    return baseThreshold * tempAdjustment;
  };

  const estimateETo = () => {
    return Math.max(2, sensorData.airTemperature / 10 + 1.5);
  };

  const exportDSSAT = () => {
    if (!decision) return;

    const csv = [
      "Stage,SoilMoisture_pct,EffectiveMoisture_pct,Trigger_pct,Deficit_mm,Rainfall_mm,RecentIrrigation_mm,AirTemp_C,ETo_mm,Decision,GrossDepth_mm,FieldArea_ha,Savings_L,Savings_pct,SoilType,IrrMethod",
      `${cropStage},${sensorData.soilMoisture},${decision.effectiveMoisture},${decision.trigger},${decision.waterDeficit?.toFixed(
        1
      ) || 0},${sensorData.rainfall},${sensorData.recentIrrigation},${
        sensorData.airTemperature
      },${decision.eTo},${decision.message},${decision.waterDeficit?.toFixed(
        1
      ) || 0},${fieldSetup.fieldArea},${
        decision.waterSaved?.toFixed(0) || 0
      },${decision.savingsPercent},${fieldSetup.soilType},${
        fieldSetup.irrigationMethod
      }`,
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wheat-irrigation-${
      new Date().toISOString().split("T")[0]
    }.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const calculateDecision = () => {
    const inputs = {
      soilMoisture: sensorData.soilMoisture,
      recentRain: sensorData.rainfall,
      recentIrrigation: sensorData.recentIrrigation,
      airTemp: sensorData.airTemperature,
      growthStage: cropStage,
      soilType: fieldSetup.soilType,
      irrigationMethod: fieldSetup.irrigationMethod,
      fieldArea: fieldSetup.fieldArea,
    };

    const effectiveSoilMoisture =
      inputs.soilMoisture + inputs.recentRain * 0.8 - inputs.recentIrrigation;
    const mad = STAGE_CONFIGS[inputs.growthStage].madPercent / 100;
    const fieldCapacity = SOIL_PARAMS[inputs.soilType].fieldCapacity;
    const tempFactor = 1 + (inputs.airTemp - 25) / 50;
    const refillTrigger = fieldCapacity * (1 - mad) * tempFactor;

    const needsIrrigation = effectiveSoilMoisture < refillTrigger;
    const deficit = Math.max(0, refillTrigger - effectiveSoilMoisture);

    const eTo = Math.max(2, inputs.airTemp / 10 + 1.5);
    const netDepth = deficit * 1.1;
    const grossDepth = netDepth / IRRIGATION_EFFICIENCY[inputs.irrigationMethod];

    const traditional = 60;
    const waterSavedL = Math.max(
      0,
      (traditional - grossDepth) * inputs.fieldArea * 10000
    );
    const savingsPercent = Math.max(
      0,
      ((traditional - grossDepth) / traditional) * 100
    );

    let result: Decision;

    if (needsIrrigation) {
      result = {
        status: "urgent",
        message: `IRRIGATE ${grossDepth.toFixed(
          1
        )}mm (net: ${netDepth.toFixed(1)}mm)`,
        waterDeficit: grossDepth,
        waterSaved: waterSavedL,
      };
    } else {
      result = {
        status:
          effectiveSoilMoisture > refillTrigger + 5 ? "canceled" : "optimal",
        message: "DO NOT IRRIGATE - OPTIMAL MOISTURE",
        waterSaved: waterSavedL,
      };
    }

    (result as any).effectiveMoisture = effectiveSoilMoisture.toFixed(1);
    (result as any).trigger = refillTrigger.toFixed(1);
    (result as any).savingsPercent = savingsPercent.toFixed(1);
    (result as any).eTo = eTo.toFixed(1);

    setDecision(result);
  };

  const handleInputChange = (field: keyof SensorData, value: string) => {
    const numValue = parseFloat(value) || 0;
    setSensorData((prev) => ({
      ...prev,
      [field]: numValue,
    }));
  };

  const getStatusColor = () => {
    if (!decision) return "";
    switch (decision.status) {
      case "canceled":
        return "decision-cancel";
      case "urgent":
        return "decision-warn";
      case "optimal":
        return "decision-ok";
      default:
        return "";
    }
  };

  const getStatusIcon = () => {
    if (!decision) return null;
    switch (decision.status) {
      case "canceled":
        return <Info className="w-6 h-6 text-sky-500" />;
      case "urgent":
        return <AlertCircle className="w-6 h-6 text-orange-500" />;
      case "optimal":
        return <CheckCircle className="w-6 h-6 text-emerald-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="app-root" style={appStyle}>
      <div className="app-shell">
        {/* Header */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-3 mb-2">
            <Droplets className="w-10 h-10 text-sky-500" />
            <span className="text-3xl">🌾</span>
            <h1 className="app-header-title">Wheat Water AI</h1>
          </div>
          <p className="app-header-subtitle">
            AI-Powered Water Management for Precision Agriculture
          </p>
        </div>

        {/* Field Setup Card */}
        <Card className="mt-4">
          <div className="section-title-row">
            <div className="section-bar" />
            <div className="section-title-text">Field Setup</div>
          </div>

          <div className="section-grid section-grid--three">
            {/* Soil Type */}
            <div>
              <label className="field-label">
                <Sprout className="w-5 h-5 text-emerald-500" />
                Soil Type
              </label>
              <Select
                value={fieldSetup.soilType}
                onValueChange={(value) =>
                  setFieldSetup((prev) => ({
                    ...prev,
                    soilType: value as FieldSetup["soilType"],
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sand">Sandy (Light)</SelectItem>
                  <SelectItem value="loam">Loamy (Medium)</SelectItem>
                  <SelectItem value="clay">Clay (Heavy)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Irrigation Method */}
            <div>
              <label className="field-label">
                <Droplets className="w-5 h-5 text-sky-500" />
                Irrigation Method
              </label>
              <Select
                value={fieldSetup.irrigationMethod}
                onValueChange={(value) =>
                  setFieldSetup((prev) => ({
                    ...prev,
                    irrigationMethod:
                      value as FieldSetup["irrigationMethod"],
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="flood">Flood (60% eff.)</SelectItem>
                  <SelectItem value="furrow">Furrow (70% eff.)</SelectItem>
                  <SelectItem value="sprinkler">Sprinkler (80% eff.)</SelectItem>
                  <SelectItem value="drip">Drip (90% eff.)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Field Area */}
            <div>
              <label className="field-label">
                <Info className="w-5 h-5 text-sky-500" />
                Field Area (ha)
              </label>
              <Input
                type="number"
                className="input-base"
                value={fieldSetup.fieldArea}
                onChange={(e) =>
                  setFieldSetup((prev) => ({
                    ...prev,
                    fieldArea: parseFloat(e.target.value) || 1,
                  }))
                }
                placeholder="1"
                min={0.1}
                step={0.1}
              />
            </div>
          </div>
        </Card>

        {/* Sensor Input Card */}
        <Card>
          <div className="section-title-row">
            <div className="section-bar section-bar-blue" />
            <div className="section-title-text">Sensor Data Input</div>
          </div>

          {/* Crop Stage Selector */}
          <div className="stage-box">
            <label className="field-label mb-2">
              <Sprout className="w-5 h-5 text-sky-600" />
              Crop Growth Stage
            </label>
            <Select
              value={cropStage}
              onValueChange={(value) => setCropStage(value as CropStage)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(STAGE_CONFIGS).map(([key, config]) => (
                  <SelectItem key={key} value={key}>
                    {config.name} - {config.madPercent}% MAD
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm mt-2">
              {getCurrentStageConfig().description}
            </p>
            <p className="text-xs mt-1 text-slate-600">
              Refill Threshold:{" "}
              <span className="font-bold text-emerald-700">
                {getRefillThreshold().toFixed(1)}% VWC
              </span>
            </p>
          </div>

          <div className="section-grid section-grid--three">
            {/* Soil Moisture */}
            <div>
              <label className="field-label">
                <Droplets className="w-5 h-5 text-sky-600" />
                Soil Moisture (% VWC)
              </label>
              <Input
                type="number"
                className="input-base"
                value={sensorData.soilMoisture}
                onChange={(e) =>
                  handleInputChange("soilMoisture", e.target.value)
                }
                placeholder="30"
              />
            </div>

            {/* Air Temperature */}
            <div>
              <label className="field-label">
                <Thermometer className="w-5 h-5 text-orange-500" />
                Air Temperature (°C)
              </label>
              <Input
                type="number"
                className="input-base"
                value={sensorData.airTemperature}
                onChange={(e) =>
                  handleInputChange("airTemperature", e.target.value)
                }
                placeholder="32"
              />
            </div>

            {/* Rainfall */}
            <div>
              <label className="field-label">
                <Cloud className="w-5 h-5 text-slate-500" />
                Recent Rainfall (mm)
              </label>
              <Input
                type="number"
                className="input-base"
                value={sensorData.rainfall}
                onChange={(e) =>
                  handleInputChange("rainfall", e.target.value)
                }
                placeholder="0"
              />
            </div>

            {/* Recent Irrigation */}
            <div>
              <label className="field-label">
                <Droplets className="w-5 h-5 text-sky-600" />
                Recent Irrigation (mm, last 3 days)
              </label>
              <Input
                type="number"
                className="input-base"
                value={sensorData.recentIrrigation}
                onChange={(e) =>
                  handleInputChange("recentIrrigation", e.target.value)
                }
                placeholder="0"
              />
            </div>
          </div>

          {/* ETc Preview Section */}
          <div className="metrics-strip">
            <div>
              <p className="metrics-label">Current ET₀ Estimate</p>
              <p className="metrics-value">
                {estimateETo().toFixed(1)} mm/day
              </p>
            </div>
            <div>
              <p className="metrics-label">Refill Threshold (Adjusted)</p>
              <p className="metrics-value">
                {getRefillThreshold().toFixed(0)}% VWC
                {sensorData.recentIrrigation > 0 && (
                  <span className="text-xs ml-2 text-slate-600">
                    (after {sensorData.recentIrrigation}mm prior irrigation)
                  </span>
                )}
              </p>
            </div>
          </div>

          <Button
            onClick={calculateDecision}
            disabled={
              sensorData.soilMoisture < 0 || sensorData.soilMoisture > 100
            }
            className="btn-primary"
          >
            Run AI Water Logic
          </Button>
        </Card>

        {/* Decision Output */}
        {decision && (
          <Card
            className={getStatusColor()}
            style={{
              background:
                decision.status === "urgent"
                  ? "linear-gradient(135deg,#fff7ed,#ffedd5)"
                  : decision.status === "optimal"
                  ? "linear-gradient(135deg,#ecfdf3,#dcfce7)"
                  : "linear-gradient(135deg,#e0f2fe,#f0f9ff)",
              borderColor:
                decision.status === "urgent"
                  ? "#fdba74"
                  : decision.status === "optimal"
                  ? "#4ade80"
                  : "#7dd3fc",
            }}
          >
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                {getStatusIcon()}
                <h2 className="text-2xl md:text-3xl font-bold">
                  {decision.message}
                </h2>
              </div>

              {decision.status === "urgent" && (
                <div className="rounded-lg p-4 border-2 mt-6 bg-white/80">
                  <p className="text-sm font-medium mb-1">Water Deficit</p>
                  <p className="text-3xl font-bold text-orange-500">
                    {decision.waterDeficit?.toFixed(1)} mm
                  </p>
                </div>
              )}

              <div className="section-grid section-grid--two mt-6">
                <div className="rounded-lg p-4 border-2 bg-white/80">
                  <p className="text-sm font-medium mb-1">Soil Balance</p>
                  <p className="text-xl font-bold">
                    Effective:{" "}
                    <span className="text-sky-600">
                      {decision.effectiveMoisture}%
                    </span>{" "}
                    vs Trigger:{" "}
                    <span className="text-orange-500">
                      {decision.trigger}%
                    </span>
                  </p>
                </div>
                <div className="rounded-lg p-4 border-2 bg-white/80">
                  <p className="text-sm font-medium mb-1">ETo & Savings</p>
                  <p className="text-xl font-bold">
                    {decision.eTo}mm/day |{" "}
                    <span className="text-emerald-600">
                      {decision.savingsPercent}%
                    </span>{" "}
                    saved
                  </p>
                </div>
              </div>

              <div className="rounded-lg p-6 border-2 mt-6 bg-white/80">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium mb-2">
                      Water Saved vs Traditional Irrigation
                    </p>
                    <p className="text-4xl font-bold text-emerald-600">
                      {decision.waterSaved?.toLocaleString()} L
                    </p>
                    <p className="text-sm mt-1">
                      (
                      {(
                        decision.waterSaved! /
                        (fieldSetup.fieldArea * LITERS_PER_MM_PER_HA)
                      ).toFixed(1)}{" "}
                      mm × {fieldSetup.fieldArea} ha)
                    </p>
                    <p className="text-lg font-semibold text-emerald-600 mt-2">
                      {decision.savingsPercent}% savings vs traditional
                    </p>
                  </div>
                  <div className="text-6xl opacity-20 select-none">🌾💧</div>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* DSSAT Export Button */}
        {decision && (
          <div className="flex justify-center">
            <Button
              onClick={exportDSSAT}
              variant="outline"
              className="btn-outline"
            >
              📊 Export for DSSAT/APSIM (.csv)
            </Button>
          </div>
        )}

        {/* Info Footer – FAO 56 */}
        <Card
          className="mt-6"
          style={{
            background: "linear-gradient(135deg,#f9fafb,#eef2ff)",
            borderColor: "#d1d5db",
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold flex items-center gap-2">
              <Info className="w-5 h-5 text-sky-600" />
              FAO 56 Calibrated Parameters (Wheat - Loamy Soil)
            </h3>
            <div className="text-2xl opacity-40 select-none">🌾💧📊</div>
          </div>

          {/* Top metrics row */}
          <div
            className="section-grid mb-4"
            style={{ gridTemplateColumns: "repeat(5, minmax(0,1fr))" }}
          >
            <div>
              <p className="text-xs text-slate-500 mb-1">Field Capacity</p>
              <p className="font-semibold text-sm">{FIELD_CAPACITY}% VWC</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">Current MAD</p>
              <p className="font-semibold text-sm">
                {getCurrentStageConfig().madPercent}%
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">Irrig. Efficiency</p>
              <p className="font-semibold text-sm">
                {(
                  IRRIGATION_EFFICIENCY[fieldSetup.irrigationMethod] * 100
                ).toFixed(0)}
                %
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">Rain Infiltration</p>
              <p className="font-semibold text-sm">80%</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">Temp Adjustment</p>
              <p className="font-semibold text-sm">Active</p>
            </div>
          </div>

          {/* Description lines */}
          <div className="text-xs text-slate-600 space-y-2">
            <p>
              <span className="font-semibold">🧪 Sensor Calibration: </span>
              These values assume standard capacitive sensors calibrated for
              loamy soil. To calibrate your sensor: (1) Test in saturated soil
              (~20% VWC = field capacity), (2) Test in air‑dry soil (~5% VWC),
              (3) Map your sensor's raw output to the 0–20% VWC range.
            </p>
            <p>
              <span className="font-semibold">🔬 Research‑Grade Features: </span>
              This system uses FAO 56‑calibrated MAD thresholds, soil water
              balance accounting (rainfall efficiency + recent irrigation),
              temperature‑adjusted ET₀ estimates, and irrigation efficiency
              factors. Data export is compatible with DSSAT‑CERES‑Wheat and
              APSIM‑Wheat simulation models.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default Index;
