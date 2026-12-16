import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { DatabaseRecord } from './DataBaseSelector';

interface DictionaryDataGridProps {
  rows: DatabaseRecord[];
}

export default function DictionaryDataGrid({ rows }: DictionaryDataGridProps) {
  if (rows.length === 0) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Typography color="text.secondary">No aggregate records match this filter.</Typography>
      </Box>
    );
  }

  return (
    <TableContainer sx={{ maxHeight: 360 }}>
      <Table stickyHeader size="small" aria-label="Anonymous database statistics">
        <TableHead>
          <TableRow>
            <TableCell>Care area</TableCell>
            <TableCell>Database number</TableCell>
            <TableCell align="right">Total records</TableCell>
            <TableCell align="right">Duplicate records</TableCell>
            <TableCell align="right">Duplicate percentage</TableCell>
            <TableCell align="right">Replicated records</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id} hover>
              <TableCell sx={{ fontWeight: 600 }}>{row.careArea}</TableCell>
              <TableCell>{row.databaseNumber}</TableCell>
              <TableCell align="right">{row.totalRecords.toLocaleString()}</TableCell>
              <TableCell align="right">{row.duplicateRecords.toLocaleString()}</TableCell>
              <TableCell align="right">
                {row.totalRecords
                  ? `${((row.duplicateRecords / row.totalRecords) * 100).toFixed(1)}%`
                  : '0.0%'}
              </TableCell>
              <TableCell align="right">{row.replicatedRecords.toLocaleString()}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
