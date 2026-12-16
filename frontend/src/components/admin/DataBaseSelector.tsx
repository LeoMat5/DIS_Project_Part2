import { useMemo, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material/Select';
import DictionaryDataGrid from './DictionaryDataGrid';

export interface DatabaseRecord {
  id: string;
  careArea: string;
  databaseNumber: number;
  totalRecords: number;
  duplicateRecords: number;
  replicatedRecords: number;
  dataMb: number;
}

interface DataBaseSelectorProps {
  records: DatabaseRecord[];
}

export default function DataBaseSelector({ records }: DataBaseSelectorProps) {
  const [careArea, setCareArea] = useState('all');
  const [search, setSearch] = useState('');
  const careAreas = useMemo(
    () => [...new Set(records.map((record) => record.careArea))].sort(),
    [records],
  );

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return records.filter((record) => (
      (careArea === 'all' || record.careArea === careArea)
      && (!query || record.careArea.toLowerCase().includes(query))
    ));
  }, [careArea, records, search]);

  const totals = useMemo(() => {
    const totalRecords = filteredRows.reduce((sum, record) => sum + record.totalRecords, 0);
    const duplicateRecords = filteredRows.reduce((sum, record) => sum + record.duplicateRecords, 0);
    const dataMb = filteredRows.reduce((sum, record) => sum + record.dataMb, 0);

    // In the all-databases view, count each shared record once rather than once per database.
    const replicatedRecordsByArea = new Map<string, number>();
    for (const record of filteredRows) {
      replicatedRecordsByArea.set(
        record.careArea,
        Math.max(replicatedRecordsByArea.get(record.careArea) ?? 0, record.replicatedRecords),
      );
    }

    return {
      totalRecords,
      duplicateRecords,
      duplicatePercentage: totalRecords ? (duplicateRecords / totalRecords) * 100 : 0,
      dataMb,
      replicatedRecords: [...replicatedRecordsByArea.values()].reduce((sum, count) => sum + count, 0),
    };
  }, [filteredRows]);

  function handleCareAreaChange(event: SelectChangeEvent) {
    setCareArea(event.target.value);
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: 2,
        }}
      >
        {[
          ['Total records', totals.totalRecords.toLocaleString()],
          ['Duplicate records', totals.duplicateRecords.toLocaleString()],
          ['Duplicate percentage', `${totals.duplicatePercentage.toFixed(1)}%`],
          ['Replicated records', totals.replicatedRecords.toLocaleString()],
          ['Data size', `${totals.dataMb.toFixed(1)} MB`],
        ].map(([label, value]) => (
          <Card key={label} variant="outlined">
            <CardContent>
              <Typography color="text.secondary" variant="body2">{label}</Typography>
              <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 700 }}>{value}</Typography>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 2,
            mb: 2,
          }}
        >
          <FormControl size="small" sx={{ minWidth: 220 }}>
            <InputLabel id="care-area-selection-label">Care Area</InputLabel>
            <Select
              labelId="care-area-selection-label"
              value={careArea}
              label="Care Area"
              onChange={handleCareAreaChange}
            >
              <MenuItem value="all">All Databases</MenuItem>
              {careAreas.map((area) => (
                <MenuItem key={area} value={area}>{area}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            size="small"
            label="Search care areas"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            sx={{ flex: 1, minWidth: 220 }}
          />
        </Box>
        <DictionaryDataGrid rows={filteredRows} />
      </Paper>
    </Box>
  );
}
