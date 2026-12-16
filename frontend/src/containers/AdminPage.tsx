import { Box, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import Brand from '../components/Brand';
import DataBaseSelector, { type DatabaseRecord } from '../components/admin/DataBaseSelector';

// TODO: Replace this demo-only data with an authenticated anonymous aggregate endpoint.
// The project currently has no admin statistics route or transaction/dataset model.
const PLACEHOLDER_DATABASE_RECORDS: DatabaseRecord[] = [
  { id: 'area-a-db-1', careArea: 'Etelä-Karjalan Hyvinvointialue', databaseNumber: 1, totalRecords: 420, duplicateRecords: 20, replicatedRecords: 390, dataMb: 18.4 },
  { id: 'area-a-db-2', careArea: 'Etelä-Karjalan Hyvinvointialue', databaseNumber: 2, totalRecords: 398, duplicateRecords: 18, replicatedRecords: 390, dataMb: 17.8 },
  { id: 'area-b-db-1', careArea: 'Uudenmaan Sairaahoitopiiri', databaseNumber: 1, totalRecords: 310, duplicateRecords: 12, replicatedRecords: 295, dataMb: 12.1 },
  { id: 'area-b-db-2', careArea: 'Uudenmaan Sairaahoitopiiri', databaseNumber: 2, totalRecords: 305, duplicateRecords: 10, replicatedRecords: 295, dataMb: 11.9 },
];

export default function AdminPageContainer() {
  const navigate = useNavigate();

  // async function getAdminStatistics() {
  //   const results = await Promise.all(
  //         databases.map(async (database) => {
  //             const statistics = await getDatabaseStatistics(database);

  //             return {
  //                 database: database.name,
  //                 statistics
  //             };
  //         })
  //     );

  //     return results;
  //   }

  // const patientDatabases = [
  //   databases.hus,
  //   databases.ekarjala
  // ]

  // const patientStatistics = await Promise.all(
  //     patientDatabases.map(async connection => {
  //         if (!connection.db) {
  //             throw new Error("Database unavailable")
  //         }

  //         const totalPatients = await connection.db
  //             .collection("patients")
  //             .countDocuments()

  //         return {
  //             database: connection.name,
  //             totalPatients
  //         }
  //     })
  // )

  // const statistics = await connection.db
  //   .collection("patients")
  //   .aggregate([
  //       {
  //           $group: {
  //               _id: "$municipality",
  //               totalPatients: { $sum: 1 }
  //           }
  //       },
  //       {
  //           $project: {
  //               _id: 0,
  //               municipality: "$_id",
  //               totalPatients: 1
  //           }
  //       }
  //   ])
  //   .toArray()

  return (
    <main className="workspace">
      <aside className="sidebar">
        <button className="brand-button" onClick={() => window.location.assign('/home')} aria-label="Go to home">
          <Brand compact />
        </button>
        <nav aria-label="Admin navigation">
          <button className="active" type="button">Statistics</button>
          <button type="button" onClick={() => navigate('/home')}>Return</button>
        </nav>
      </aside>
      <div className="workspace__content">
        <header className="workspace__title">
          <Box>
            <Typography component="h1" variant="h5" sx={{ fontWeight: 700, margin: 0 }}>
              Admin statistics
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              Anonymous, aggregated dataset overview
            </Typography>
          </Box>
        </header>

        <Box
          role="note"
          sx={{
            border: '1px solid',
            borderColor: 'warning.light',
            borderRadius: 2,
            bgcolor: 'warning.50',
            px: 2,
            py: 1.25,
            color: 'warning.dark',
          }}
        >
          Demo data only; all sample databases are MongoDB. Customer-identifying fields are not collected or displayed.
        </Box>

        <DataBaseSelector
          records={PLACEHOLDER_DATABASE_RECORDS}
        />
      </div>
    </main>
  );
}